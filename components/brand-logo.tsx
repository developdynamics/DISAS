const sizeClasses = {
  sm: "size-9",
  md: "size-12",
} as const;

export function BrandLogo({ size = "md", className = "" }: { size?: keyof typeof sizeClasses; className?: string }) {
  return (
    <span className={`flex shrink-0 items-center justify-center overflow-visible ${sizeClasses[size]} ${className}`}>
      <img src="/assets/ddlogo.png" alt="Development Dynamics" className="size-full scale-[1.9] object-contain object-center" />
    </span>
  );
}
