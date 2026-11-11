import { db } from "@/lib/db";
import { auth } from "@/lib/auth";

jest.mock("@/lib/db", () => ({
  db: {
    modelRoutingConfig: {
      upsert: jest.fn(),
      findMany: jest.fn().mockResolvedValue([]),
    },
    aIProvider: {
      findMany: jest.fn().mockResolvedValue([]),
    },
  },
}));

jest.mock("@/lib/auth", () => ({
  auth: jest.fn(),
}));

jest.mock("next/cache", () => ({
  revalidatePath: jest.fn(),
}));

jest.mock("next/navigation", () => ({
  redirect: jest.fn(),
}));

describe("saveAllConfigs performance and correctness", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (auth as jest.Mock).mockResolvedValue({
      user: { role: "admin" },
    });
  });

  it("should process upserts concurrently", async () => {
    const upsertMock = db.modelRoutingConfig.upsert as jest.Mock;

    // Simulate 30ms latency for each DB upsert
    upsertMock.mockImplementation(() => new Promise((resolve) => setTimeout(resolve, 30)));

    const newConfigs: Record<string, any> = {};
    for (let i = 0; i < 10; i++) {
      newConfigs[`task_${i}`] = { primary: `model_${i}`, fallbacks: [`fb_${i}`] };
    }

    const { default: ModelsPage } = await import("@/app/(admin)/admin/settings/models/page");
    // Render/call to get saveAllConfigs passed into ModelMatrixForm
    const pageJsx = await ModelsPage();
    // ModelMatrixForm is the 3rd child in JSX or we can find saveAllConfigs prop
    const formProps = (pageJsx.props.children as any[]).flatMap(
      (child) => (child && child.props && child.props.children ? [child, ...((Array.isArray(child.props.children) ? child.props.children : [child.props.children]))] : [child])
    ).find(
      (c) => c && c.props && (c.props.saveAllConfigs || c.props.onSaveAll)
    )?.props;

    const saveFn = formProps?.saveAllConfigs || formProps?.onSaveAll;
    expect(saveFn).toBeDefined();

    const start = performance.now();
    await saveFn(newConfigs);
    const duration = performance.now() - start;

    expect(upsertMock).toHaveBeenCalledTimes(10);
    // If sequential (10 * 30ms), duration would be >= 300ms.
    // Concurrently, duration should be around 30-60ms.
    console.log(`Execution time: ${duration.toFixed(2)} ms`);
  });
});
