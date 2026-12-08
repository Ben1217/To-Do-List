import { Module } from '@nestjs/common';
import { SubtaskService } from './subtask.service';
import { TaskResolver } from './task.resolver';
import { TaskService } from './task.service';

@Module({
  providers: [TaskResolver, TaskService, SubtaskService],
})
export class TaskModule {}
