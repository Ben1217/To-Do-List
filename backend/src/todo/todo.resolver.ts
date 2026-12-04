import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import type { Todo } from '../generated/prisma/client';
import type {
  CreateTodoInput,
  IMutation,
  IQuery,
  UpdateTodoInput,
} from '../graphql';
import { TodoService } from './todo.service';

/**
 * Resolves the operations declared in todo.graphql. Implementing the generated
 * IQuery and IMutation interfaces keeps these signatures in step with the schema.
 */
@Resolver('Todo')
export class TodoResolver implements IQuery, IMutation {
  constructor(private readonly todoService: TodoService) {}

  @Query('todos')
  todos(): Promise<Todo[]> {
    return this.todoService.findAll();
  }

  @Query('todo')
  todo(@Args('id') id: number): Promise<Todo | null> {
    return this.todoService.findOne(id);
  }

  @Mutation('createTodo')
  createTodo(@Args('input') input: CreateTodoInput): Promise<Todo> {
    return this.todoService.create(input);
  }

  @Mutation('updateTodo')
  updateTodo(
    @Args('id') id: number,
    @Args('input') input: UpdateTodoInput,
  ): Promise<Todo> {
    return this.todoService.update(id, input);
  }

  @Mutation('deleteTodo')
  deleteTodo(@Args('id') id: number): Promise<Todo> {
    return this.todoService.remove(id);
  }
}
