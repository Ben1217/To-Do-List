import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import type {
  CreateTaskTemplateInput,
  IMutation,
  IQuery,
  TaskTemplate,
} from '../graphql';
import { TemplateService } from './template.service';

type TemplateQueries = Pick<IQuery, 'taskTemplates'>;
type TemplateMutations = Pick<
  IMutation,
  'createTaskTemplate' | 'deleteTaskTemplate'
>;

/** Resolves the template operations declared in template.graphql. */
@Resolver('TaskTemplate')
export class TemplateResolver implements TemplateQueries, TemplateMutations {
  constructor(private readonly templateService: TemplateService) {}

  @Query('taskTemplates')
  taskTemplates(): Promise<TaskTemplate[]> {
    return this.templateService.findAll();
  }

  @Mutation('createTaskTemplate')
  createTaskTemplate(
    @Args('input') input: CreateTaskTemplateInput,
  ): Promise<TaskTemplate> {
    return this.templateService.create(input);
  }

  @Mutation('deleteTaskTemplate')
  deleteTaskTemplate(@Args('id') id: number): Promise<TaskTemplate> {
    return this.templateService.remove(id);
  }
}
