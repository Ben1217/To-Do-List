import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/prisma/prisma.service';

interface GraphQLError {
  message: string;
  extensions?: { code?: string };
}

interface GraphQLResponse<T> {
  data?: T | null;
  errors?: GraphQLError[];
}

interface TaskFields {
  id: number;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  dueDate: string | null;
  categoryId: number | null;
  category: { id: number; name: string } | null;
  subtasks: { id: number; title: string; completed: boolean }[];
  position: number;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

interface CategoryFields {
  id: number;
  name: string;
  color: string;
}

const TASK = `id title description status priority dueDate categoryId
  category { id name } subtasks { id title completed } position completedAt createdAt updatedAt`;
const CATEGORY = 'id name color';

const TASKS = `query { tasks { ${TASK} } }`;
const GET_TASK = `query ($id: Int!) { task(id: $id) { ${TASK} } }`;
const CREATE_TASK = `mutation ($input: CreateTaskInput!) { createTask(input: $input) { ${TASK} } }`;
const UPDATE_TASK = `mutation ($id: Int!, $input: UpdateTaskInput!) { updateTask(id: $id, input: $input) { ${TASK} } }`;
const TOGGLE_TASK = `mutation ($id: Int!) { toggleTask(id: $id) { ${TASK} } }`;
const DELETE_TASK = `mutation ($id: Int!) { deleteTask(id: $id) { ${TASK} } }`;
const RESTORE_TASK = `mutation ($id: Int!) { restoreTask(id: $id) { ${TASK} } }`;
const REORDER_TASKS = `mutation ($ids: [Int!]!) { reorderTasks(ids: $ids) { id position } }`;
const ADD_SUBTASK = `mutation ($taskId: Int!, $title: String!) { addSubtask(taskId: $taskId, title: $title) { ${TASK} } }`;
const UPDATE_SUBTASK = `mutation ($id: Int!, $input: UpdateSubtaskInput!) { updateSubtask(id: $id, input: $input) { ${TASK} } }`;
const DELETE_SUBTASK = `mutation ($id: Int!) { deleteSubtask(id: $id) { ${TASK} } }`;
const CATEGORIES = `query { categories { ${CATEGORY} } }`;
const CREATE_CATEGORY = `mutation ($input: CreateCategoryInput!) { createCategory(input: $input) { ${CATEGORY} } }`;
const UPDATE_CATEGORY = `mutation ($id: Int!, $input: UpdateCategoryInput!) { updateCategory(id: $id, input: $input) { ${CATEGORY} } }`;
const DELETE_CATEGORY = `mutation ($id: Int!) { deleteCategory(id: $id) { ${CATEGORY} } }`;
const TEMPLATES = `query { taskTemplates { id name title priority categoryId subtasks } }`;
const CREATE_TEMPLATE = `mutation ($input: CreateTaskTemplateInput!) { createTaskTemplate(input: $input) { id name subtasks } }`;
const DELETE_TEMPLATE = `mutation ($id: Int!) { deleteTaskTemplate(id: $id) { id } }`;

describe('To-do GraphQL API (e2e)', () => {
  let app: INestApplication<App>;
  let prisma: PrismaService;

  const gql = async <T>(
    query: string,
    variables?: Record<string, unknown>,
  ): Promise<GraphQLResponse<T>> => {
    const response = await request(app.getHttpServer())
      .post('/graphql')
      .send({ query, variables })
      .expect(200);

    return response.body as GraphQLResponse<T>;
  };

  const errorCode = (response: GraphQLResponse<unknown>): string | undefined =>
    response.errors?.[0]?.extensions?.code;

  const createTask = async (
    input: Record<string, unknown>,
  ): Promise<TaskFields> => {
    const { data, errors } = await gql<{ createTask: TaskFields }>(
      CREATE_TASK,
      { input },
    );
    expect(errors).toBeUndefined();
    return data!.createTask;
  };

  const createCategory = async (
    input: Record<string, unknown>,
  ): Promise<CategoryFields> => {
    const { data } = await gql<{ createCategory: CategoryFields }>(
      CREATE_CATEGORY,
      { input },
    );
    return data!.createCategory;
  };

  const listTasks = async (): Promise<TaskFields[]> => {
    const { data } = await gql<{ tasks: TaskFields[] }>(TASKS);
    return data!.tasks;
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await prisma.subtask.deleteMany();
    await prisma.task.deleteMany();
    await prisma.taskTemplate.deleteMany();
    await prisma.category.deleteMany();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('tasks', () => {
    it('creates a task with defaults, trimmed text and ISO dates', async () => {
      const task = await createTask({ title: '  Buy milk  ' });

      expect(task).toMatchObject({
        title: 'Buy milk',
        description: null,
        status: 'PENDING',
        priority: 'MEDIUM',
        dueDate: null,
        category: null,
        subtasks: [],
        completedAt: null,
      });
      expect(new Date(task.createdAt).toISOString()).toBe(task.createdAt);
    });

    it('creates a task with every field, including its category and steps', async () => {
      const work = await createCategory({ name: 'Work', color: 'PURPLE' });

      const task = await createTask({
        title: 'Prepare report',
        description: 'Quarterly numbers',
        priority: 'HIGH',
        status: 'IN_PROGRESS',
        dueDate: '2026-12-24',
        categoryId: work.id,
        subtasks: ['Collect data', 'Write summary'],
      });

      expect(task).toMatchObject({
        priority: 'HIGH',
        status: 'IN_PROGRESS',
        dueDate: '2026-12-24',
        categoryId: work.id,
        category: { id: work.id, name: 'Work' },
      });
      expect(task.subtasks.map((step) => step.title)).toEqual([
        'Collect data',
        'Write summary',
      ]);
    });

    it('lists the newest task first, and fetches one task by id', async () => {
      const first = await createTask({ title: 'First' });
      const second = await createTask({ title: 'Second' });

      expect((await listTasks()).map((task) => task.id)).toEqual([
        second.id,
        first.id,
      ]);
      const found = await gql<{ task: TaskFields }>(GET_TASK, { id: first.id });
      expect(found.data!.task).toEqual(first);
    });

    it('updates only the fields that were sent, and clears with null', async () => {
      const task = await createTask({
        title: 'Buy milk',
        description: '2L',
        dueDate: '2026-12-10',
      });

      const { data } = await gql<{ updateTask: TaskFields }>(UPDATE_TASK, {
        id: task.id,
        input: { priority: 'LOW', dueDate: null },
      });

      expect(data!.updateTask).toMatchObject({
        title: 'Buy milk',
        description: '2L',
        priority: 'LOW',
        dueDate: null,
      });
    });

    it('toggles a task to completed and back, keeping completedAt in step', async () => {
      const task = await createTask({ title: 'Water plants' });

      const done = await gql<{ toggleTask: TaskFields }>(TOGGLE_TASK, {
        id: task.id,
      });
      const reopened = await gql<{ toggleTask: TaskFields }>(TOGGLE_TASK, {
        id: task.id,
      });

      expect(done.data!.toggleTask.status).toBe('COMPLETED');
      expect(done.data!.toggleTask.completedAt).not.toBeNull();
      expect(reopened.data!.toggleTask.status).toBe('PENDING');
      expect(reopened.data!.toggleTask.completedAt).toBeNull();
    });

    it('deletes a task so it disappears, and restores it to undo the delete', async () => {
      const task = await createTask({ title: 'Call mum', subtasks: ['Dial'] });

      await gql(DELETE_TASK, { id: task.id });
      expect(await listTasks()).toEqual([]);
      const gone = await gql<{ task: TaskFields | null }>(GET_TASK, {
        id: task.id,
      });
      expect(gone.data!.task).toBeNull();

      const restored = await gql<{ restoreTask: TaskFields }>(RESTORE_TASK, {
        id: task.id,
      });
      expect(restored.data!.restoreTask.subtasks).toHaveLength(1);
      expect((await listTasks()).map((item) => item.id)).toEqual([task.id]);
    });

    it('puts tasks in the order the user chose', async () => {
      const a = await createTask({ title: 'A' });
      const b = await createTask({ title: 'B' });
      const c = await createTask({ title: 'C' });

      await gql(REORDER_TASKS, { ids: [a.id, c.id, b.id] });

      expect((await listTasks()).map((task) => task.title)).toEqual([
        'A',
        'C',
        'B',
      ]);
    });

    it('reports NOT_FOUND for unknown or deleted tasks', async () => {
      const task = await createTask({ title: 'Temporary' });
      await gql(DELETE_TASK, { id: task.id });

      expect(
        errorCode(
          await gql(UPDATE_TASK, { id: task.id, input: { title: 'X' } }),
        ),
      ).toBe('NOT_FOUND');
      expect(errorCode(await gql(TOGGLE_TASK, { id: 404 }))).toBe('NOT_FOUND');
      expect(errorCode(await gql(DELETE_TASK, { id: 404 }))).toBe('NOT_FOUND');
      expect(errorCode(await gql(RESTORE_TASK, { id: 404 }))).toBe('NOT_FOUND');
      expect(errorCode(await gql(REORDER_TASKS, { ids: [404] }))).toBe(
        'NOT_FOUND',
      );
    });

    it('reports BAD_REQUEST and stores nothing for invalid input', async () => {
      const blank = await gql(CREATE_TASK, { input: { title: '   ' } });
      const badCategory = await gql(CREATE_TASK, {
        input: { title: 'A', categoryId: 999 },
      });

      expect(errorCode(blank)).toBe('BAD_REQUEST');
      expect(errorCode(badCategory)).toBe('BAD_REQUEST');
      expect(await listTasks()).toEqual([]);
    });

    it('rejects a due date that is not a real calendar day', async () => {
      // Apollo answers a variable that fails its scalar check with HTTP 400.
      const response = await request(app.getHttpServer())
        .post('/graphql')
        .send({
          query: CREATE_TASK,
          variables: { input: { title: 'A', dueDate: '2026-02-30' } },
        })
        .expect(400);

      expect(errorCode(response.body as GraphQLResponse<unknown>)).toBe(
        'BAD_USER_INPUT',
      );
      expect(await listTasks()).toEqual([]);
    });

    it('never sends stack traces or file paths to the client', async () => {
      const response = await request(app.getHttpServer())
        .post('/graphql')
        .send({ query: GET_TASK, variables: { id: 'not-a-number' } });
      const body = JSON.stringify(response.body);

      expect(body).not.toContain('stacktrace');
      expect(body).not.toContain('node_modules');
    });
  });

  describe('subtasks', () => {
    it('adds, ticks off and removes steps of a task', async () => {
      const task = await createTask({ title: 'Move house' });

      const added = await gql<{ addSubtask: TaskFields }>(ADD_SUBTASK, {
        taskId: task.id,
        title: ' Pack boxes ',
      });
      const step = added.data!.addSubtask.subtasks[0];
      expect(step).toMatchObject({ title: 'Pack boxes', completed: false });

      const ticked = await gql<{ updateSubtask: TaskFields }>(UPDATE_SUBTASK, {
        id: step.id,
        input: { completed: true },
      });
      expect(ticked.data!.updateSubtask.subtasks[0].completed).toBe(true);

      const removed = await gql<{ deleteSubtask: TaskFields }>(DELETE_SUBTASK, {
        id: step.id,
      });
      expect(removed.data!.deleteSubtask.subtasks).toEqual([]);
    });

    it('reports NOT_FOUND for a missing step', async () => {
      expect(errorCode(await gql(DELETE_SUBTASK, { id: 404 }))).toBe(
        'NOT_FOUND',
      );
    });
  });

  describe('categories', () => {
    it('creates, lists, renames and recolours categories', async () => {
      const home = await createCategory({ name: 'home' });
      await createCategory({ name: 'Errands', color: 'ORANGE' });

      const { data } = await gql<{ categories: CategoryFields[] }>(CATEGORIES);
      expect(data!.categories.map((category) => category.name)).toEqual([
        'Errands',
        'home',
      ]);
      expect(home.color).toBe('BLUE');

      const renamed = await gql<{ updateCategory: CategoryFields }>(
        UPDATE_CATEGORY,
        { id: home.id, input: { name: 'Home', color: 'GREEN' } },
      );
      expect(renamed.data!.updateCategory).toMatchObject({
        name: 'Home',
        color: 'GREEN',
      });
    });

    it('reports CONFLICT for a name that is already taken in any case', async () => {
      await createCategory({ name: 'Work' });

      expect(
        errorCode(await gql(CREATE_CATEGORY, { input: { name: 'WORK' } })),
      ).toBe('CONFLICT');
    });

    it('keeps tasks when their category is deleted', async () => {
      const work = await createCategory({ name: 'Work' });
      const task = await createTask({ title: 'Report', categoryId: work.id });

      await gql(DELETE_CATEGORY, { id: work.id });

      const found = await gql<{ task: TaskFields }>(GET_TASK, { id: task.id });
      expect(found.data!.task).toMatchObject({
        categoryId: null,
        category: null,
      });
    });
  });

  describe('templates', () => {
    it('saves, lists and deletes task templates', async () => {
      const created = await gql<{
        createTaskTemplate: { id: number; subtasks: string[] };
      }>(CREATE_TEMPLATE, {
        input: {
          name: 'Weekly review',
          title: 'Review the week',
          subtasks: ['Clear inbox', 'Plan next week'],
        },
      });
      const template = created.data!.createTaskTemplate;
      expect(template.subtasks).toEqual(['Clear inbox', 'Plan next week']);

      const listed = await gql<{ taskTemplates: unknown[] }>(TEMPLATES);
      expect(listed.data!.taskTemplates).toHaveLength(1);

      await gql(DELETE_TEMPLATE, { id: template.id });
      const after = await gql<{ taskTemplates: unknown[] }>(TEMPLATES);
      expect(after.data!.taskTemplates).toEqual([]);
    });

    it('reports CONFLICT for a duplicate template name', async () => {
      const input = { name: 'Chores', title: 'Do chores' };
      await gql(CREATE_TEMPLATE, { input });

      expect(errorCode(await gql(CREATE_TEMPLATE, { input }))).toBe('CONFLICT');
    });
  });
});
