export interface CheckoutResult {
    orderId: string;
    amount: number;
    authority: string;
    paymentUrl: string;
}
export declare function createCheckout(userId: string, courseId: string): Promise<CheckoutResult>;
export declare function verifyPayment(authority: string): Promise<{
    paid: boolean;
    orderId: string;
    refId: string;
}>;
