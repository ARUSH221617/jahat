"use client";

import { useEffect, useState, use } from "react";
import { useRouter } from "next/navigation";
import { TransactionForm } from "../../transaction-form";
import { toast } from "sonner";

interface EditTransactionPageProps {
  params: Promise<{ id: string }>;
}

export default function EditTransactionPage({
  params,
}: EditTransactionPageProps) {
  const router = useRouter();
  const { id } = use(params);
  const [transaction, setTransaction] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchTransaction = async () => {
      try {
        const response = await fetch(`/api/admin/transactions/${id}`);
        if (!response.ok) {
          throw new Error("Failed to fetch transaction details");
        }
        const data = await response.json();
        setTransaction(data);
      } catch (error) {
        console.error("Error fetching transaction:", error);
        toast.error("Failed to load transaction details");
        router.push("/admin/transactions");
      } finally {
        setLoading(false);
      }
    };

    fetchTransaction();
  }, [id, router]);

  if (loading) {
    return (
      <div className="p-4 md:p-6 text-center text-muted-foreground">
        Loading transaction details...
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6">
      <div className="bg-card text-card-foreground rounded-lg border shadow-sm p-4 md:p-6 max-w-2xl mx-auto">
        <h2 className="text-xl font-semibold mb-6 border-b pb-4">
          Edit Transaction
        </h2>
        <TransactionForm
          initialData={transaction}
          onSuccess={() => {
            toast.success("Transaction updated successfully");
            router.push("/admin/transactions");
          }}
          onCancel={() => router.push("/admin/transactions")}
        />
      </div>
    </div>
  );
}
