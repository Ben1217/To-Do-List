import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import type {
  Category,
  CreateCategoryInput,
  IMutation,
  IQuery,
  UpdateCategoryInput,
} from '../graphql';
import { CategoryService } from './category.service';

type CategoryQueries = Pick<IQuery, 'categories'>;
type CategoryMutations = Pick<
  IMutation,
  'createCategory' | 'updateCategory' | 'deleteCategory'
>;

/** Resolves the category operations declared in category.graphql. */
@Resolver('Category')
export class CategoryResolver implements CategoryQueries, CategoryMutations {
  constructor(private readonly categoryService: CategoryService) {}

  @Query('categories')
  categories(): Promise<Category[]> {
    return this.categoryService.findAll();
  }

  @Mutation('createCategory')
  createCategory(@Args('input') input: CreateCategoryInput): Promise<Category> {
    return this.categoryService.create(input);
  }

  @Mutation('updateCategory')
  updateCategory(
    @Args('id') id: number,
    @Args('input') input: UpdateCategoryInput,
  ): Promise<Category> {
    return this.categoryService.update(id, input);
  }

  @Mutation('deleteCategory')
  deleteCategory(@Args('id') id: number): Promise<Category> {
    return this.categoryService.remove(id);
  }
}
