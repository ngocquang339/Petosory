import { cmsService } from './cmsService';

export const blogService = {
  async getBlogs() {
    return cmsService.getPublicBlogs();
  },

  async getBlogById(idOrSlug) {
    const blog = await cmsService.getPublicBlogByIdOrSlug(idOrSlug);
    if (!blog) throw new Error('Không tìm thấy bài viết');
    return blog;
  },
};
