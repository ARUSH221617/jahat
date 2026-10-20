export default function AuthorizeLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="flex-1 min-h-screen flex flex-col">
      {children}
    </div>
  );
}
