export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-[#fafbfd] flex flex-col">
      {children}
    </div>
  );
}
