import express, { Request, Response } from 'express';
import { getAllTransactions, createTransaction, getDailyStats, clearAllTransactions } from './db/transactions.ts';
import { getAllSales, createSaleEntry, createSaleBatch, deleteSaleEntry } from './db/sales.ts';
import { getAllProducts, createProduct, updateProduct, deleteProduct } from './db/products.ts';
import { parseListenerPayload } from './utils/parser.ts';
import {
  handleAuthStatus,
  handleRegisterOptions,
  handleRegisterVerify,
  handleAuthOptions,
  handleAuthVerify,
  handlePinUnlock,
  handleResetBiometrics,
  createSession,
} from './auth/webauthnService.ts';
import {
  hasMasterPin,
  setMasterPin,
  verifyMasterPin,
  changeMasterPin,
  resetMasterPin,
} from './auth/pinService.ts';
import { synthesizeIndonesianSpeech } from './lib/geminiTts.ts';
import { buildPaymentSpeechText } from './utils/ttsHelper.ts';

export const app = express();

app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Set no-cache headers for all /api endpoints to prevent stale data
app.use('/api', (_req: Request, res: Response, next) => {
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, proxy-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  next();
});

// Set for Server-Sent Events (SSE) subscribers
export const sseClients = new Set<Response>();

export function broadcastSSE(data: object) {
  const message = `data: ${JSON.stringify(data)}\n\n`;
  for (const client of sseClients) {
    try {
      client.write(message);
    } catch {
      sseClients.delete(client);
    }
  }
}

// Keep-alive heartbeat for SSE every 25s
setInterval(() => {
  for (const client of sseClients) {
    try {
      client.write(': heartbeat\n\n');
    } catch {
      sseClients.delete(client);
    }
  }
}, 25000);

// SSE Endpoint for real-time transactions stream
app.get('/api/events', (req: Request, res: Response) => {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no',
  });

  res.write(': connected\n\n');
  sseClients.add(res);

  req.on('close', () => {
    sseClients.delete(res);
  });
});

// Fetch transactions and daily stats (supports optional ?startDate=YYYY-MM-DD&endDate=YYYY-MM-DD)
app.get('/api/transactions', async (req: Request, res: Response) => {
  try {
    const { startDate, endDate } = req.query as { startDate?: string; endDate?: string };
    const [transactions, stats] = await Promise.all([
      getAllTransactions(100, { startDate, endDate }),
      getDailyStats(),
    ]);

    res.json({
      success: true,
      transactions,
      stats,
    });
  } catch (error: any) {
    console.error('API Error /api/transactions:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to fetch transactions',
    });
  }
});

// Sales Endpoints (Persisted in PostgreSQL database for multi-device sync)
app.get('/api/sales', async (req: Request, res: Response) => {
  try {
    const { date } = req.query as { date?: string };
    const salesList = await getAllSales(date);
    res.json({
      success: true,
      sales: salesList,
    });
  } catch (error: any) {
    console.error('API Error /api/sales:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to fetch sales',
    });
  }
});

app.post('/api/sales', async (req: Request, res: Response) => {
  try {
    const entry = req.body;
    if (!entry || !entry.id || !entry.product || !entry.date) {
      return res.status(400).json({
        success: false,
        message: 'Invalid sale entry data',
      });
    }

    const saved = await createSaleEntry(entry);

    // Broadcast real-time to all connected devices
    broadcastSSE({
      type: 'SALE_ADDED',
      sale: saved,
    });

    res.json({
      success: true,
      sale: saved,
    });
  } catch (error: any) {
    console.error('Error creating sale entry:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to create sale entry',
    });
  }
});

app.post('/api/sales/batch', async (req: Request, res: Response) => {
  try {
    const { entries } = req.body;
    if (!Array.isArray(entries) || entries.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'Invalid entries array',
      });
    }

    const saved = await createSaleBatch(entries);

    // Broadcast real-time to all connected devices
    broadcastSSE({
      type: 'SALES_BATCH_ADDED',
      entries: saved,
    });

    res.json({
      success: true,
      count: saved.length,
    });
  } catch (error: any) {
    console.error('Error creating batch sales:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to create batch sales',
    });
  }
});

app.delete('/api/sales/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const deleted = await deleteSaleEntry(id);

    // Broadcast real-time to all connected devices
    broadcastSSE({
      type: 'SALE_DELETED',
      id,
    });

    res.json({
      success: true,
      deleted,
    });
  } catch (error: any) {
    console.error('Error deleting sale entry:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to delete sale entry',
    });
  }
});

// Products (Menu) Endpoints (Persisted in PostgreSQL database for multi-device sync)
app.get('/api/products', async (_req: Request, res: Response) => {
  try {
    const productsList = await getAllProducts();
    res.json({
      success: true,
      products: productsList,
    });
  } catch (error: any) {
    console.error('API Error /api/products:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to fetch products',
    });
  }
});

app.post('/api/products', async (req: Request, res: Response) => {
  try {
    const { name, price, image } = req.body || {};
    const parsedPrice = Number(price);
    if (!name || typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Nama menu wajib diisi',
      });
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      return res.status(400).json({
        success: false,
        message: 'Harga menu tidak valid',
      });
    }
    if (!image || typeof image !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'Gambar menu wajib diisi',
      });
    }

    const created = await createProduct({
      name: name.trim(),
      price: parsedPrice,
      image,
    });
    const productsList = await getAllProducts();

    broadcastSSE({
      type: 'PRODUCTS_UPDATED',
      products: productsList,
    });

    res.json({
      success: true,
      product: created,
      products: productsList,
    });
  } catch (error: any) {
    console.error('Error creating product:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to create product',
    });
  }
});

app.put('/api/products/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { name, price, image } = req.body || {};
    const parsedPrice = Number(price);
    if (!name || typeof name !== 'string' || !name.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Nama menu wajib diisi',
      });
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      return res.status(400).json({
        success: false,
        message: 'Harga menu tidak valid',
      });
    }
    if (!image || typeof image !== 'string') {
      return res.status(400).json({
        success: false,
        message: 'Gambar menu wajib diisi',
      });
    }

    const updated = await updateProduct(id, {
      name: name.trim(),
      price: parsedPrice,
      image,
    });

    if (!updated) {
      return res.status(404).json({
        success: false,
        message: 'Menu tidak ditemukan',
      });
    }

    const productsList = await getAllProducts();
    broadcastSSE({
      type: 'PRODUCTS_UPDATED',
      products: productsList,
    });

    res.json({
      success: true,
      product: updated,
      products: productsList,
    });
  } catch (error: any) {
    console.error('Error updating product:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to update product',
    });
  }
});

app.delete('/api/products/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const deleted = await deleteProduct(id);
    const productsList = await getAllProducts();

    broadcastSSE({
      type: 'PRODUCTS_UPDATED',
      products: productsList,
    });

    res.json({
      success: true,
      deleted,
      products: productsList,
    });
  } catch (error: any) {
    console.error('Error deleting product:', error);
    res.status(500).json({
      success: false,
      error: error.message || 'Failed to delete product',
    });
  }
});

// Webhook receiver for AH Listener (supports JSON & URL-encoded)
const handleWebhook = async (req: Request, res: Response) => {
  try {
    const payload = req.body || {};
    console.log('Incoming AH Listener webhook payload:', JSON.stringify(payload));

    const parsed = parseListenerPayload(payload);

    if (!parsed.amount || parsed.amount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Could not extract valid transaction amount from payload',
        received: payload,
      });
    }

    const inserted = await createTransaction({
      amount: parsed.amount,
      title: parsed.title,
      sender: parsed.sender,
      source: parsed.source,
      rawMessage: parsed.rawMessage || JSON.stringify(payload),
      time: parsed.time,
    });

    const stats = await getDailyStats();

    // Broadcast in real-time to all connected mobile clients
    broadcastSSE({
      type: 'NEW_TRANSACTION',
      transaction: inserted,
      stats,
    });

    return res.status(200).json({
      success: true,
      message: 'Transaction saved and broadcasted successfully',
      data: inserted,
      stats,
    });
  } catch (error: any) {
    console.error('Webhook error:', error);
    return res.status(500).json({
      success: false,
      error: error.message || 'Failed to process webhook',
    });
  }
};

app.post('/api/webhook', handleWebhook);
app.post('/api/listener', handleWebhook);

// Reset / Clear all transactions endpoint
app.post('/api/clear', async (_req: Request, res: Response) => {
  try {
    await clearAllTransactions();
    const stats = await getDailyStats();

    broadcastSSE({
      type: 'CLEARED_ALL',
      stats,
    });

    res.json({
      success: true,
      message: 'All transaction logs cleared successfully',
      stats,
    });
  } catch (error: any) {
    console.error('Clear error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// Simulation endpoint for quick testing from UI
app.post('/api/simulate', async (req: Request, res: Response) => {
  try {
    const { amount, source, title, sender } = req.body || {};
    const testAmount = amount ? Number(amount) : Math.floor(Math.random() * 450000) + 50000;
    const testSource = source || ['BCA', 'QRIS', 'DANA', 'BRI', 'Mandiri'][Math.floor(Math.random() * 5)];
    const testTitle = title || `${testSource} Masuk`;

    const now = new Date();
    const timeStr = now.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false }).replace('.', ':');

    const inserted = await createTransaction({
      amount: testAmount,
      title: testTitle,
      source: testSource,
      sender: sender || 'TEST SIMULATOR',
      rawMessage: `Simulasi transaksi dari AH Listener: ${testTitle} sebesar Rp ${testAmount.toLocaleString('id-ID')}`,
      time: timeStr,
    });

    const stats = await getDailyStats();

    broadcastSSE({
      type: 'NEW_TRANSACTION',
      transaction: inserted,
      stats,
    });

    res.json({
      success: true,
      transaction: inserted,
      stats,
    });
  } catch (error: any) {
    console.error('Simulation error:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// PIN Authentication & Global Persistence Endpoints
app.get('/api/auth/pin-status', async (_req: Request, res: Response) => {
  try {
    const exists = await hasMasterPin();
    res.json({ success: true, hasMasterPin: exists });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/auth/pin-setup', async (req: Request, res: Response) => {
  try {
    const { pin } = req.body || {};
    if (!pin) {
      return res.status(400).json({ success: false, error: 'PIN wajib diisi.' });
    }
    await setMasterPin(pin);
    const session = createSession('pin');
    res.json({
      success: true,
      message: 'PIN berhasil dibuat dan disimpan untuk semua perangkat.',
      sessionToken: session.token,
    });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err.message });
  }
});

app.post('/api/auth/pin-verify', async (req: Request, res: Response) => {
  try {
    const { pin } = req.body || {};
    if (!pin) {
      return res.status(400).json({ success: false, error: 'PIN wajib diisi.' });
    }
    const clientIdentifier = (req.headers['x-forwarded-for'] as string) || req.ip || 'client';
    const result = await verifyMasterPin(pin, clientIdentifier);

    if (result.locked) {
      return res.status(429).json({
        success: false,
        locked: true,
        lockRemainingSeconds: result.lockRemainingSeconds,
        error: `Terlalu banyak percobaan. Akses dikunci selama ${result.lockRemainingSeconds} detik.`,
      });
    }

    if (!result.valid) {
      return res.status(401).json({
        success: false,
        valid: false,
        remainingAttempts: result.remainingAttempts,
        error: `PIN tidak cocok. Sisa percobaan: ${result.remainingAttempts || 0}.`,
      });
    }

    const session = createSession('pin');
    res.json({
      success: true,
      verified: true,
      sessionToken: session.token,
      message: 'PIN cocok. Akses diberikan.',
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

app.post('/api/auth/pin-change', async (req: Request, res: Response) => {
  try {
    const { currentPin, newPin } = req.body || {};
    if (!currentPin || !newPin) {
      return res.status(400).json({ success: false, error: 'PIN lama dan PIN baru wajib diisi.' });
    }
    const clientIdentifier = (req.headers['x-forwarded-for'] as string) || req.ip || 'client';
    await changeMasterPin(currentPin, newPin, clientIdentifier);
    res.json({
      success: true,
      message: 'PIN berhasil diubah untuk semua perangkat.',
    });
  } catch (err: any) {
    res.status(400).json({ success: false, error: err.message });
  }
});

app.post('/api/auth/pin-reset', async (_req: Request, res: Response) => {
  try {
    await resetMasterPin();
    res.json({
      success: true,
      message: 'Master PIN berhasil direset. Silakan buat PIN baru.',
    });
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message });
  }
});

// Biometric / WebAuthn & PIN Authentication Endpoints
app.get('/api/auth/status', handleAuthStatus);
app.get('/api/auth/webauthn/status', handleAuthStatus);
app.post('/api/auth/webauthn/register-options', handleRegisterOptions);
app.post('/api/auth/webauthn/register-verify', handleRegisterVerify);
app.post('/api/auth/webauthn/auth-options', handleAuthOptions);
app.post('/api/auth/webauthn/auth-verify', handleAuthVerify);
app.post('/api/auth/pin-unlock', handlePinUnlock);
app.post('/api/auth/webauthn/reset', handleResetBiometrics);

// Neural Indonesian Text-to-Speech endpoint (Gemini TTS)
app.post('/api/tts', async (req: Request, res: Response) => {
  try {
    const { text, amount, voiceName } = (req.body || {}) as {
      text?: string;
      amount?: number;
      voiceName?: string;
    };

    const resolvedText =
      typeof text === 'string' && text.trim()
        ? text.trim()
        : typeof amount === 'number' && Number.isFinite(amount)
          ? buildPaymentSpeechText(amount)
          : '';

    if (!resolvedText) {
      return res.status(400).json({
        success: false,
        error: 'Teks atau nominal suara wajib diisi.',
      });
    }

    const result = await synthesizeIndonesianSpeech(resolvedText, voiceName);
    return res.json({
      success: true,
      audioBase64: result.audioBase64,
      mimeType: result.mimeType,
      voiceName: result.voiceName,
      cached: result.cached,
    });
  } catch (error: any) {
    console.error('TTS API error:', error);
    const status = typeof error?.statusCode === 'number' ? error.statusCode : 500;
    return res.status(status).json({
      success: false,
      error: error?.message || 'Gagal menghasilkan suara notifikasi.',
    });
  }
});

// Status / Health check
app.get('/api/health', async (_req: Request, res: Response) => {
  try {
    const stats = await getDailyStats();
    res.json({
      status: 'ok',
      activeSSEClients: sseClients.size,
      stats,
      appUrl: process.env.APP_URL || null,
    });
  } catch (error: any) {
    res.status(500).json({ status: 'error', error: error.message });
  }
});
