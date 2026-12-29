import Image from "next/image";

export default function BrandIcon({
  name,
  icon,
  size = "w-6 h-6",
}: {
  name: string;
  icon: string;
  size?: string;
}) {
  if (!icon) {
    return (
      <div
        className={`relative ${size} shrink-0 overflow-hidden rounded-full bg-[#E3D8C6] flex items-center justify-center text-[#6B5338] font-bold text-xs`}
      >
        {name.trim().charAt(0) || "?"}
      </div>
    );
  }

  return (
    <div className={`relative ${size} shrink-0 overflow-hidden rounded-full`}>
      <Image src={icon} alt={name} fill sizes="96px" className="object-cover" />
    </div>
  );
}
