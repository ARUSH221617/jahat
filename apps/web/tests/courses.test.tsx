
import { render, screen, waitFor } from '@testing-library/react';
import CoursesPage from '../src/app/(default)/courses/page';

// Mock the Dialog components
jest.mock('@/components/ui/dialog', () => ({
  Dialog: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogContent: ({ children }: { children: React.ReactNode }) => <div data-testid="dialog-content">{children}</div>,
  DialogHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogTitle: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogDescription: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogTrigger: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogFooter: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogClose: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

jest.mock('next/navigation', () => ({
  useSearchParams: () => ({
    get: jest.fn().mockReturnValue(null),
  }),
  useRouter: () => ({
    push: jest.fn(),
  }),
}));

// Mock the db
jest.mock('@/lib/db', () => ({
  db: {
    course: {
      findMany: jest.fn().mockResolvedValue([
        {
          id: '1',
          duration: '4 weeks',
          instructorId: 'inst-1',
          productId: 'prod-1',
          grade: 'grade-7',
          product: {
            id: 'prod-1',
            title: 'Test Course 1',
            slug: 'test-course-1',
            description: 'Test Description 1',
            price: 1000,
            thumbnail: '/test-image.jpg',
            type: 'COURSE',
            categories: [{ id: 'cat-1', name: 'Technology', slug: 'technology' }],
          },
          instructor: { name: 'Test Instructor 1' },
        },
      ]),
    },
    contentCategory: {
      findMany: jest.fn().mockResolvedValue([{ id: 'cat-1', name: 'Technology' }]),
    },
    product: {
      findMany: jest.fn().mockResolvedValue([
        {
          id: 'prod-1',
          title: 'Test Course 1',
          slug: 'test-course-1',
          description: 'Test Description 1',
          price: 1000,
          thumbnail: '/test-image.jpg',
          type: 'COURSE',
          categories: [{ id: 'cat-1', name: 'Technology', slug: 'technology' }],
          courses: [
            {
              id: '1',
              duration: '4 weeks',
              instructorId: 'inst-1',
              productId: 'prod-1',
              grade: { slug: 'grade-7', name: 'پایه هفتم' },
              category: { name: 'Technology' },
              instructor: { name: 'Test Instructor 1' },
            },
          ],
        },
      ]),
    },
    setting: {
      findUnique: jest.fn().mockResolvedValue({ key: 'currency', value: 'IRR' }),
    },
    orderItem: {
      groupBy: jest.fn().mockResolvedValue([]),
    },
    comment: {
      groupBy: jest.fn().mockResolvedValue([]),
    },
  },
}));

describe('CoursesPage', () => {
  it('renders filters and courses', async () => {
    const resolvedElement = await CoursesPage();
    render(resolvedElement);

    await waitFor(() => {
        expect(screen.getByText('Test Course 1')).toBeInTheDocument();
    });

    // Verify "مشاهده دوره" button is enabled
    const viewDetailsButtons = screen.getAllByText('مشاهده دوره');
    const link = viewDetailsButtons[0].closest('a');
    expect(link).toHaveAttribute('href', '/courses/test-course-1');
  });
});
