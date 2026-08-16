import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import ContactsTable from "./contacts-table";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function AdminContactsPage() {
  const contacts = await db.contact.findMany({
    orderBy: {
      createdAt: "desc"
    }
  });
  
  return (
    <div className="p-4 md:p-6">
      <Card>
        <CardHeader>
          <CardTitle>پیام‌های تماس با ما</CardTitle>
        </CardHeader>
        <CardContent>
          <ContactsTable initialData={contacts as any} />
        </CardContent>
      </Card>
    </div>
  );
}
