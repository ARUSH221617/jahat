export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {


  return (
    <div className="min-h-screen relative bg-gray-50">
      {children}
    </div>
  );
}

