"use client";

import { useState, useMemo } from "react";
import {
  collection,
  addDoc,
  updateDoc,
  doc,
  serverTimestamp,
} from "firebase/firestore";
import { X, CircleDollarSign, PenLine, Plus } from "lucide-react";
import { db } from "@/lib/firebase";
import type { Brand, Drink, AddOn } from "@/lib/brands";
import DatePicker from "@/components/log/date-picker";
import BrandField from "@/components/log/log-modal/brand-field";
import DrinkField from "@/components/log/log-modal/drink-field";
import AddOnField from "@/components/log/log-modal/addon-field";
import QuickPicks from "@/components/log/log-modal/quick-picks";
import type { LogEntry } from "@/lib/types";
import { STICKER_CARD_BASE } from "@/lib/sticker-card";
import { STICKER_BUTTON_BASE } from "@/lib/sticker-button";
import { toDateString } from "@/lib/history-utils";
import { useSearchIndex, type SearchDrink } from "@/lib/hooks/useSearchIndex";

export default function LogModal({
  open,
  onClose,
  uid,
  editingLog,
  brands,
  logs,
  onSuccess,
}: {
  open: boolean;
  onClose: () => void;
  uid: string;
  editingLog?: LogEntry | null;
  brands: Brand[];
  logs: LogEntry[];
  onSuccess?: (message: string) => void;
}) {
  const initialBrand = editingLog
    ? brands.find((b) => b.slug === editingLog.brandSlug) ?? brands.find((b) => b.name === editingLog.brand) ?? null
    : null;
  const initialDrink =
    editingLog && initialBrand
      ? initialBrand.drinks.find((d) => d.id === editingLog.drinkId) ??
        initialBrand.drinks.find((d) => d.name === editingLog.drink) ??
        null
      : null;
  const initialAddOns = editingLog?.addOns ?? [];

  const [brandInput, setBrandInput] = useState(editingLog?.brand ?? "");
  const [selectedBrand, setSelectedBrand] = useState<Brand | null>(initialBrand);

  const [drinkInput, setDrinkInput] = useState(editingLog?.drink ?? "");
  const [selectedDrink, setSelectedDrink] = useState<Drink | null>(initialDrink);

  const [size, setSize] = useState<"M" | "L">(editingLog?.size || "M");
  const [amount, setAmount] = useState(editingLog ? String(editingLog.amount) : "");
  const [date, setDate] = useState(editingLog?.date ?? toDateString(new Date()));
  const [note, setNote] = useState(editingLog?.note ?? "");
  const [selectedAddOns, setSelectedAddOns] = useState<AddOn[]>(initialAddOns);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const [addOnSectionOpen, setAddOnSectionOpen] = useState(initialAddOns.length > 0);
  const [noteSectionOpen, setNoteSectionOpen] = useState(!!editingLog?.note);

  const resetForm = () => {
    setBrandInput("");
    setSelectedBrand(null);
    setDrinkInput("");
    setSelectedDrink(null);
    setSize("M");
    setAmount("");
    setDate(toDateString(new Date()));
    setNote("");
    setSelectedAddOns([]);
    setAddOnSectionOpen(false);
    setNoteSectionOpen(false);
  };

  const searchIndex = useSearchIndex();

  const filteredDrinks = useMemo(() => {
    if (selectedBrand) {
      return selectedBrand.drinks.filter((d) => d.name.includes(drinkInput));
    }
    if (!drinkInput) return [];
    return searchIndex.drinks.filter((d) => d.name.includes(drinkInput));
  }, [selectedBrand, drinkInput, searchIndex.drinks]);

  const quickPicks = useMemo(() => {
    if (editingLog) return [];
    const countMap = new Map<string, { count: number; mostRecent: LogEntry }>();
    for (const log of logs) {
      const key = `${log.brand}-${log.drink}-${log.size ?? ""}`;
      const existing = countMap.get(key);
      if (existing) {
        existing.count += 1;
      } else {
        countMap.set(key, { count: 1, mostRecent: log });
      }
    }
    return Array.from(countMap.values())
      .sort((a, b) => b.count - a.count)
      .slice(0, 6)
      .map((v) => v.mostRecent);
  }, [logs, editingLog]);

  const hasSizeOptions = selectedDrink
    ? selectedDrink.prices.M !== selectedDrink.prices.L
    : false;

  const addOns = selectedBrand?.addOns ?? [];

  const computeAmount = (drink: Drink, sizeValue: "M" | "L", addOnsList: AddOn[]) =>
    drink.prices[sizeValue] + addOnsList.reduce((sum, a) => sum + a.price, 0);

  const amountTouched = amount.trim() !== "";
  const parsedAmount = Number(amount);
  const isAmountValid = amountTouched && Number.isFinite(parsedAmount) && parsedAmount > 0;

  const handleBrandInputChange = (value: string) => {
    setBrandInput(value);
    if (selectedBrand && value !== selectedBrand.name) {
      setSelectedBrand(null);
      setDrinkInput("");
      setSelectedDrink(null);
      setAmount("");
    }
  };

  const handleSelectBrand = (brand: Brand) => {
    setSelectedBrand(brand);
    setBrandInput(brand.name);
    setDrinkInput("");
    setSelectedDrink(null);
    setAmount("");
    setSelectedAddOns([]);
  };

  const handleDrinkInputChange = (value: string) => {
    setDrinkInput(value);
    if (selectedDrink && value !== selectedDrink.name) {
      setSelectedDrink(null);
    }
  };

  const handleDrinkFocus = () => {
    if (!selectedBrand) searchIndex.loadIndex();
  };

  const handleSelectDrink = (drink: Drink) => {
    setSelectedDrink(drink);
    setDrinkInput(drink.name);
    setSize("M");
    setAmount(String(computeAmount(drink, "M", selectedAddOns)));
  };

  const handleSelectCrossBrandDrink = (d: SearchDrink) => {
    const brand = brands.find((b) => b.slug === d.brandSlug) ?? null;
    setSelectedBrand(brand);
    setBrandInput(d.brandName);
    setSelectedDrink(d);
    setDrinkInput(d.name);
    setSize("M");
    setAmount(String(d.prices.M));
    setSelectedAddOns([]);
  };

  const handleQuickPick = (entry: LogEntry) => {
    const brand = brands.find((b) => b.slug === entry.brandSlug) ?? brands.find((b) => b.name === entry.brand) ?? null;
    const drink =
      brand?.drinks.find((d) => d.id === entry.drinkId) ?? brand?.drinks.find((d) => d.name === entry.drink) ?? null;
    setSelectedBrand(brand);
    setBrandInput(entry.brand);
    setSelectedDrink(drink);
    setDrinkInput(entry.drink);
    setSize(entry.size ?? "M");
    setAmount(String(entry.amount));
    setSelectedAddOns([]);
  };

  const handleSizeChange = (value: "M" | "L") => {
    setSize(value);
    if (selectedDrink) {
      setAmount(String(computeAmount(selectedDrink, value, selectedAddOns)));
    }
  };

  const handleToggleAddOn = (addOn: AddOn) => {
    setSelectedAddOns((prev) => {
      const exists = prev.some((a) => a.name === addOn.name);
      const next = exists ? prev.filter((a) => a.name !== addOn.name) : [...prev, addOn];
      if (selectedDrink) {
        setAmount(String(computeAmount(selectedDrink, size, next)));
      }
      return next;
    });
  };

  const handleClearBrand = () => {
    setBrandInput("");
    setSelectedBrand(null);
    setDrinkInput("");
    setSelectedDrink(null);
    setAmount("");
    setSelectedAddOns([]);
  };

  const handleClearDrink = () => {
    setDrinkInput("");
    setSelectedDrink(null);
  };

  const handleCollapseAddOns = () => {
    setSelectedAddOns([]);
    setAddOnSectionOpen(false);
    if (selectedDrink) {
      setAmount(String(computeAmount(selectedDrink, size, [])));
    }
  };

  const handleCollapseNote = () => {
    setNote("");
    setNoteSectionOpen(false);
  };

  const handleSubmit = async () => {
    if (!selectedBrand || !selectedDrink || !isAmountValid) return;
    setSubmitting(true);
    setError("");
    try {
      const payload = {
        uid,
        brand: selectedBrand.name,
        drink: selectedDrink.name,
        brandSlug: selectedBrand.slug,
        drinkId: selectedDrink.id ?? null,
        size: hasSizeOptions ? size : null,
        amount: parsedAmount,
        date: date,
        note,
        addOns: selectedAddOns,
      };
      if (editingLog) {
        await updateDoc(doc(db, "logs", editingLog.id), payload);
      } else {
        await addDoc(collection(db, "logs"), {
          ...payload,
          createdAt: serverTimestamp(),
        });
      }
      resetForm();
      onSuccess?.(editingLog ? "已更新紀錄" : "已新增一筆紀錄");
      onClose();
    } catch {
      setError("儲存失敗,請稍後再試");
    } finally {
      setSubmitting(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-5 z-50 animate-in fade-in duration-200">
      <div className={`${STICKER_CARD_BASE} max-w-sm w-full overflow-hidden shadow-[6px_6px_0_0_#3C332B] animate-in fade-in zoom-in-95 duration-200`}>
      <div className="max-h-[90vh] overflow-y-auto p-6">
        <div className="flex justify-between items-center mb-5">
          <h2 className="text-lg font-bold text-[#3C332B]">
            {editingLog ? "編輯消費紀錄" : "記一筆消費"}
          </h2>
          <button onClick={onClose} aria-label="關閉" className="text-[#8A7A63] cursor-pointer transition-colors hover:text-[#3C332B]">
            <X className="w-4 h-4" />
          </button>
        </div>

        <QuickPicks entries={quickPicks} brands={brands} onPick={handleQuickPick} />

        <div className="mb-4">
          <label className="text-sm text-[#8A7A63] block mb-1">日期</label>
          <DatePicker value={date} onChange={setDate} />
        </div>

        <BrandField
          brands={brands}
          brandInput={brandInput}
          selectedBrand={selectedBrand}
          onInputChange={handleBrandInputChange}
          onSelect={handleSelectBrand}
          onClear={handleClearBrand}
        />

        <DrinkField
          selectedBrand={selectedBrand}
          drinkInput={drinkInput}
          drinkOptions={filteredDrinks}
          placeholder={selectedBrand ? "輸入或選擇飲料" : "輸入飲料名稱(可跨品牌搜尋)"}
          onInputChange={handleDrinkInputChange}
          onFocus={handleDrinkFocus}
          onSelect={handleSelectDrink}
          onSelectCrossBrand={handleSelectCrossBrandDrink}
          onClear={handleClearDrink}
        />

        {hasSizeOptions && (
          <div className="mb-4">
            <label className="text-sm text-[#8A7A63] block mb-1">杯型</label>
            <div className="flex gap-2">
              <button
                onClick={() => handleSizeChange("M")}
                className={`flex-1 rounded-2xl py-3 text-sm font-medium cursor-pointer transition-all ${
                  size === "M"
                    ? "border-[3px] border-[#3C332B] bg-[#F6F2EA] text-[#C9732F] shadow-[4px_4px_0_0_#3C332B]"
                    : "border-[3px] border-[#E3D8C6] text-[#4A3424] hover:border-[#C9732F]"
                }`}
              >
                中杯 M
              </button>
              <button
                onClick={() => handleSizeChange("L")}
                className={`flex-1 rounded-2xl py-3 text-sm font-medium cursor-pointer transition-all ${
                  size === "L"
                    ? "border-[3px] border-[#3C332B] bg-[#F6F2EA] text-[#C9732F] shadow-[4px_4px_0_0_#3C332B]"
                    : "border-[3px] border-[#E3D8C6] text-[#4A3424] hover:border-[#C9732F]"
                }`}
              >
                大杯 L
              </button>
            </div>
          </div>
        )}

        <AddOnField
          addOns={addOns}
          selected={selectedAddOns}
          sectionOpen={addOnSectionOpen}
          onToggle={handleToggleAddOn}
          onOpenSection={() => setAddOnSectionOpen(true)}
          onCollapseSection={handleCollapseAddOns}
        />

        <div className="mb-4">
          <label className="text-sm text-[#8A7A63] block mb-1">金額(可修改)</label>
          <div
            className={`flex items-center gap-2.5 rounded-2xl border-[3px] bg-[#F6F2EA] px-4 shadow-[4px_4px_0_0_#3C332B] transition-shadow focus-within:shadow-[6px_6px_0_0_#A6C285] ${
              amountTouched && !isAmountValid ? "border-[#A3372B]" : "border-[#3C332B]"
            }`}
          >
            <CircleDollarSign className="h-4 w-4 shrink-0 text-[#6B5D4F]" aria-hidden="true" />
            <input
              type="number"
              min="1"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="選飲料後自動帶入"
              className="min-w-0 flex-1 bg-transparent py-3 text-sm font-medium text-[#3C332B] placeholder:text-[#9A8B7A] focus:outline-none"
            />
          </div>
          {amountTouched && !isAmountValid && (
            <p className="mt-1 text-xs text-[#A3372B]">金額需為大於0的數字</p>
          )}
        </div>

        {noteSectionOpen ? (
        <div className="mb-5">
          <div className="flex items-center gap-1 mb-1">
            <label className="text-sm text-[#8A7A63]">備註</label>
            <button
              type="button"
              onClick={handleCollapseNote}
              aria-label="收合備註欄位"
              className="text-[#8A7A63] cursor-pointer transition-colors hover:text-[#3C332B]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="flex items-center gap-2.5 rounded-2xl border-[3px] border-[#3C332B] bg-[#F6F2EA] px-4 shadow-[4px_4px_0_0_#3C332B] transition-shadow focus-within:shadow-[6px_6px_0_0_#A6C285]">
            <PenLine className="h-4 w-4 shrink-0 text-[#6B5D4F]" aria-hidden="true" />
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="甜度、冰塊"
              autoFocus
              className="min-w-0 flex-1 bg-transparent py-3 text-sm font-medium text-[#3C332B] placeholder:text-[#9A8B7A] focus:outline-none"
            />
          </div>
        </div>
        ) : (
          <button
            type="button"
            onClick={() => setNoteSectionOpen(true)}
            className="mb-5 flex items-center gap-1 rounded-full border-2 border-dashed border-[#C9BBA2] px-3 py-1.5 text-xs font-medium text-[#8A7A63] transition-colors cursor-pointer hover:border-[#3C332B] hover:text-[#3C332B]"
          >
            <Plus className="h-3 w-3" />
            備註・選填
          </button>
        )}

        {error && <p className="text-[#A3372B] text-sm mb-3">{error}</p>}

        <button
          onClick={handleSubmit}
          disabled={!selectedBrand || !selectedDrink || !isAmountValid || submitting}
          className={`${STICKER_BUTTON_BASE} w-full rounded-xl py-3 font-bold disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-x-0 disabled:hover:translate-y-0 disabled:hover:shadow-[3px_3px_0_0_#3C332B]`}
        >
          {submitting
            ? editingLog
              ? "儲存中..."
              : "新增中..."
            : editingLog
            ? "儲存變更"
            : "新增紀錄"}
        </button>
      </div>
      </div>
    </div>
  );
}
