import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import type {
  CreateTaskInput,
  IMutation,
  IQuery,
  Task,
  UpdateSubtaskInput,
  UpdateTaskInput,
} from '../graphql';
import { SubtaskService } from './subtask.service';
import { TaskService } from './task.service';

type TaskQueries = Pick<IQuery, 'tasks' | 'task'>;
type TaskMutations = Pick<
  IMutation,
  | 'createTask'
  | 'updateTask'
  | 'toggleTask'
  | 'deleteTask'
  | 'restoreTask'
  | 'reorderTasks'
  | 'addSubtask'
  | 'updateSubtask'
  | 'deleteSubtask'
>;

/**
 * Resolves the task operations declared in task.graphql. Implementing the
 * generated interfaces keeps these signatures in step with the schema; the
 * services hold the rules.
 */
@Resolver('Task')
export class TaskResolver implements TaskQueries, TaskMutations {
  constructor(
    private readonly taskService: TaskService,
    private readonly subtaskService: SubtaskService,
  ) {}

  @Query('tasks')
  tasks(): Promise<Task[]> {
    return this.taskService.findAll();
  }

  @Query('task')
  task(@Args('id') id: number): Promise<Task | null> {
    return this.taskService.findOne(id);
  }

  @Mutation('createTask')
  createTask(@Args('input') input: CreateTaskInput): Promise<Task> {
    return this.taskService.create(input);
  }

  @Mutation('updateTask')
  updateTask(
    @Args('id') id: number,
    @Args('input') input: UpdateTaskInput,
  ): Promise<Task> {
    return this.taskService.update(id, input);
  }

  @Mutation('toggleTask')
  toggleTask(@Args('id') id: number): Promise<Task> {
    return this.taskService.toggle(id);
  }

  @Mutation('deleteTask')
  deleteTask(@Args('id') id: number): Promise<Task> {
    return this.taskService.remove(id);
  }

  @Mutation('restoreTask')
  restoreTask(@Args('id') id: number): Promise<Task> {
    return this.taskService.restore(id);
  }

  @Mutation('reorderTasks')
  reorderTasks(@Args('ids') ids: number[]): Promise<Task[]> {
    return this.taskService.reorder(ids);
  }

  @Mutation('addSubtask')
  addSubtask(
    @Args('taskId') taskId: number,
    @Args('title') title: string,
  ): Promise<Task> {
    return this.subtaskService.add(taskId, title);
  }

  @Mutation('updateSubtask')
  updateSubtask(
    @Args('id') id: number,
    @Args('input') input: UpdateSubtaskInput,
  ): Promise<Task> {
    return this.subtaskService.update(id, input);
  }

  @Mutation('deleteSubtask')
  deleteSubtask(@Args('id') id: number): Promise<Task> {
    return this.subtaskService.remove(id);
  }
}
