export default function ReaderLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="h-[100dvh] w-full overflow-hidden overscroll-none bg-[#131926]">
      {children}
    </div>
  );
}
