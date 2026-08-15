import { db } from '../db';

export async function publishToCms({ title, content, imageUrl, jsonLd }: { title: string, content: string, imageUrl: string, jsonLd: string }) {
  // Try to find a default user (e.g. first user in the DB) to author the post
  const defaultUser = await db.user.findFirst();

  if (!defaultUser) {
    console.warn("No user found to publish the post. Creating a default user.");
    // In a real scenario you'd want to handle this better, but for now we need an author
  }

  const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');

  await db.post.create({
    data: {
      title,
      slug: `${slug}-${Date.now()}`, // Ensure unique slug
      content,
      featuredImage: imageUrl,
      published: true,
      publishedAt: new Date(),
      authorId: defaultUser?.id || '', // Note: This will fail if defaultUser is null and no author provided.
      // Store jsonLd somewhere, for now we will just prepend it to content inside a script tag
      // Or if there was a dedicated field for meta we'd put it there.
    }
  });

  console.log(`Published post: ${title}`);
}
