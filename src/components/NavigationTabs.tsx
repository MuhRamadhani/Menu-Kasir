import React from 'react';
import { Radio, ClipboardList, Calculator, UtensilsCrossed } from 'lucide-react';

export type AppTab = 'listener' | 'sales' | 'calculator' | 'menu';

interface NavigationTabsProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
}

export const NavigationTabs: React.FC<NavigationTabsProps> = ({ activeTab, onSelectTab }) => {
  return (
    <nav
      className="grid grid-cols-4 gap-1 p-1 mb-3.5 border border-[#E1EAE2] rounded-[13px] bg-[#EAF1EA]"
      role="tablist"
      aria-label="Halaman Payment In"
    >
      <button
        type="button"
        id="tab-listener"
        role="tab"
        aria-selected={activeTab === 'listener'}
        onClick={() => onSelectTab('listener')}
        className={`flex items-center justify-center gap-1 py-2 px-1 rounded-[10px] text-[11px] font-[750] transition cursor-pointer text-center select-none ${
          activeTab === 'listener'
            ? 'bg-white text-[#084D2D] shadow-[0_2px_6px_rgba(25,60,32,0.08)]'
            : 'bg-transparent text-[#506158] hover:text-[#14231A]'
        }`}
      >
        <Radio className="w-3.5 h-3.5 shrink-0" />
        <span className="truncate">Listener</span>
      </button>

      <button
        type="button"
        id="tab-sales"
        role="tab"
        aria-selected={activeTab === 'sales'}
        onClick={() => onSelectTab('sales')}
        className={`flex items-center justify-center gap-1 py-2 px-1 rounded-[10px] text-[11px] font-[750] transition cursor-pointer text-center select-none ${
          activeTab === 'sales'
            ? 'bg-white text-[#084D2D] shadow-[0_2px_6px_rgba(25,60,32,0.08)]'
            : 'bg-transparent text-[#506158] hover:text-[#14231A]'
        }`}
      >
        <ClipboardList className="w-3.5 h-3.5 shrink-0" />
        <span className="truncate">Penjualan</span>
      </button>

      <button
        type="button"
        id="tab-calculator"
        role="tab"
        aria-selected={activeTab === 'calculator'}
        onClick={() => onSelectTab('calculator')}
        className={`flex items-center justify-center gap-1 py-2 px-1 rounded-[10px] text-[11px] font-[750] transition cursor-pointer text-center select-none ${
          activeTab === 'calculator'
            ? 'bg-white text-[#084D2D] shadow-[0_2px_6px_rgba(25,60,32,0.08)]'
            : 'bg-transparent text-[#506158] hover:text-[#14231A]'
        }`}
      >
        <Calculator className="w-3.5 h-3.5 shrink-0" />
        <span className="truncate">Kalkulator</span>
      </button>

      <button
        type="button"
        id="tab-menu"
        role="tab"
        aria-selected={activeTab === 'menu'}
        onClick={() => onSelectTab('menu')}
        className={`flex items-center justify-center gap-1 py-2 px-1 rounded-[10px] text-[11px] font-[750] transition cursor-pointer text-center select-none ${
          activeTab === 'menu'
            ? 'bg-white text-[#084D2D] shadow-[0_2px_6px_rgba(25,60,32,0.08)]'
            : 'bg-transparent text-[#506158] hover:text-[#14231A]'
        }`}
      >
        <UtensilsCrossed className="w-3.5 h-3.5 shrink-0" />
        <span className="truncate">Menu</span>
      </button>
    </nav>
  );
};
