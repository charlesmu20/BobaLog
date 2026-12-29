export function DropdownPanel({ children }: { children: React.ReactNode }) {
  return (
    <div className="absolute left-0 right-0 bg-white border-[3px] border-[#3C332B] rounded-2xl shadow-[4px_4px_0_0_#3C332B] mt-1.5 z-10 overflow-hidden animate-in fade-in slide-in-from-top-1 duration-150">
      <div className="max-h-48 overflow-y-auto py-1.5">{children}</div>
    </div>
  );
}

export const DROPDOWN_ITEM_CLASS =
  "px-4 py-2 text-sm cursor-pointer hover:bg-[#F6EFE4] rounded-lg mx-1.5 text-[#4A3424]";
