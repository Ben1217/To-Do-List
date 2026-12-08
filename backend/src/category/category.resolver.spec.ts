import { Test } from '@nestjs/testing';
import { CategoryResolver } from './category.resolver';
import { CategoryService } from './category.service';

describe('CategoryResolver', () => {
  const categoryService = {
    findAll: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };
  let resolver: CategoryResolver;

  beforeEach(async () => {
    jest.resetAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        CategoryResolver,
        { provide: CategoryService, useValue: categoryService },
      ],
    }).compile();
    resolver = moduleRef.get(CategoryResolver);
  });

  it('passes each operation to the category service', async () => {
    const result = { id: 1 };
    Object.values(categoryService).forEach((fn) =>
      fn.mockResolvedValue(result),
    );

    await expect(resolver.categories()).resolves.toBe(result);
    await expect(resolver.createCategory({ name: 'Home' })).resolves.toBe(
      result,
    );
    await expect(resolver.updateCategory(1, { color: 'RED' })).resolves.toBe(
      result,
    );
    await expect(resolver.deleteCategory(1)).resolves.toBe(result);

    expect(categoryService.create).toHaveBeenCalledWith({ name: 'Home' });
    expect(categoryService.update).toHaveBeenCalledWith(1, { color: 'RED' });
    expect(categoryService.remove).toHaveBeenCalledWith(1);
  });
});
