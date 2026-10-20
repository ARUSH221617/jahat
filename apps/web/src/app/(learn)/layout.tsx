export default function LearnLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="dark flex-1 min-h-screen bg-background text-foreground selection:bg-primary/20 selection:text-primary">
      <main className="flex-1 min-h-screen bg-background">{children}</main>
    </div>
  );
}


