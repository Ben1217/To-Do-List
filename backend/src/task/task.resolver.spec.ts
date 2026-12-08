import { Test } from '@nestjs/testing';
import { SubtaskService } from './subtask.service';
import { TaskResolver } from './task.resolver';
import { TaskService } from './task.service';

describe('TaskResolver', () => {
  const taskService = {
    findAll: jest.fn(),
    findOne: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    toggle: jest.fn(),
    remove: jest.fn(),
    restore: jest.fn(),
    reorder: jest.fn(),
  };
  const subtaskService = {
    add: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };
  let resolver: TaskResolver;

  beforeEach(async () => {
    jest.resetAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        TaskResolver,
        { provide: TaskService, useValue: taskService },
        { provide: SubtaskService, useValue: subtaskService },
      ],
    }).compile();
    resolver = moduleRef.get(TaskResolver);
  });

  it('passes each task operation to the task service', async () => {
    const result = { id: 1 };
    Object.values(taskService).forEach((fn) => fn.mockResolvedValue(result));

    await expect(resolver.tasks()).resolves.toBe(result);
    await expect(resolver.task(1)).resolves.toBe(result);
    await expect(resolver.createTask({ title: 'A' })).resolves.toBe(result);
    await expect(resolver.updateTask(1, { title: 'B' })).resolves.toBe(result);
    await expect(resolver.toggleTask(1)).resolves.toBe(result);
    await expect(resolver.deleteTask(1)).resolves.toBe(result);
    await expect(resolver.restoreTask(1)).resolves.toBe(result);
    await expect(resolver.reorderTasks([2, 1])).resolves.toBe(result);

    expect(taskService.findOne).toHaveBeenCalledWith(1);
    expect(taskService.create).toHaveBeenCalledWith({ title: 'A' });
    expect(taskService.update).toHaveBeenCalledWith(1, { title: 'B' });
    expect(taskService.reorder).toHaveBeenCalledWith([2, 1]);
  });

  it('passes each subtask operation to the subtask service', async () => {
    const task = { id: 1 };
    Object.values(subtaskService).forEach((fn) => fn.mockResolvedValue(task));

    await expect(resolver.addSubtask(1, 'Step')).resolves.toBe(task);
    await expect(resolver.updateSubtask(4, { completed: true })).resolves.toBe(
      task,
    );
    await expect(resolver.deleteSubtask(4)).resolves.toBe(task);

    expect(subtaskService.add).toHaveBeenCalledWith(1, 'Step');
    expect(subtaskService.update).toHaveBeenCalledWith(4, { completed: true });
    expect(subtaskService.remove).toHaveBeenCalledWith(4);
  });
});
