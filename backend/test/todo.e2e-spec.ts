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

interface TodoFields {
  id: number;
  title: string;
  description: string | null;
  completed: boolean;
  createdAt: string;
  updatedAt: string;
}

const FIELDS = 'id title description completed createdAt updatedAt';

const CREATE = `mutation ($input: CreateTodoInput!) { createTodo(input: $input) { ${FIELDS} } }`;
const LIST = `query { todos { ${FIELDS} } }`;
const GET = `query ($id: Int!) { todo(id: $id) { ${FIELDS} } }`;
const UPDATE = `mutation ($id: Int!, $input: UpdateTodoInput!) { updateTodo(id: $id, input: $input) { ${FIELDS} } }`;
const DELETE = `mutation ($id: Int!) { deleteTodo(id: $id) { ${FIELDS} } }`;

describe('Todo GraphQL API (e2e)', () => {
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

  const createTodo = async (input: Record<string, unknown>) => {
    const { data } = await gql<{ createTodo: TodoFields }>(CREATE, { input });

    return data!.createTodo;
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
    await prisma.todo.deleteMany();
  });

  afterAll(async () => {
    await app.close();
  });

  it('creates a to-do with trimmed fields and default values', async () => {
    const todo = await createTodo({ title: '  Buy milk  ' });

    expect(todo).toMatchObject({
      title: 'Buy milk',
      description: null,
      completed: false,
    });
    expect(Number.isInteger(todo.id)).toBe(true);
  });

  it('returns dates as ISO-8601 strings', async () => {
    const todo = await createTodo({ title: 'Buy milk' });

    expect(new Date(todo.createdAt).toISOString()).toBe(todo.createdAt);
    expect(new Date(todo.updatedAt).toISOString()).toBe(todo.updatedAt);
  });

  it('lists to-dos newest first', async () => {
    const first = await createTodo({ title: 'First' });
    const second = await createTodo({ title: 'Second' });

    const { data } = await gql<{ todos: TodoFields[] }>(LIST);

    expect(data!.todos.map((todo) => todo.id)).toEqual([second.id, first.id]);
  });

  it('fetches one to-do by id, and null for an unknown id', async () => {
    const todo = await createTodo({ title: 'Buy milk', description: '2L' });

    const found = await gql<{ todo: TodoFields | null }>(GET, { id: todo.id });
    const missing = await gql<{ todo: TodoFields | null }>(GET, {
      id: todo.id + 1000,
    });

    expect(found.data!.todo).toEqual(todo);
    expect(missing.errors).toBeUndefined();
    expect(missing.data!.todo).toBeNull();
  });

  it('updates only the fields that were sent', async () => {
    const todo = await createTodo({ title: 'Buy milk', description: '2L' });

    const { data } = await gql<{ updateTodo: TodoFields }>(UPDATE, {
      id: todo.id,
      input: { completed: true },
    });

    expect(data!.updateTodo).toMatchObject({
      id: todo.id,
      title: 'Buy milk',
      description: '2L',
      completed: true,
    });
  });

  it('clears the description when null is sent', async () => {
    const todo = await createTodo({ title: 'Buy milk', description: '2L' });

    const { data } = await gql<{ updateTodo: TodoFields }>(UPDATE, {
      id: todo.id,
      input: { description: null },
    });

    expect(data!.updateTodo.description).toBeNull();
  });

  it('deletes a to-do so it is no longer listed', async () => {
    const todo = await createTodo({ title: 'Buy milk' });

    const deleted = await gql<{ deleteTodo: TodoFields }>(DELETE, {
      id: todo.id,
    });
    const { data } = await gql<{ todos: TodoFields[] }>(LIST);

    expect(deleted.data!.deleteTodo).toEqual(todo);
    expect(data!.todos).toEqual([]);
  });

  it('reports NOT_FOUND when updating or deleting an unknown id', async () => {
    const update = await gql(UPDATE, { id: 404, input: { completed: true } });
    const remove = await gql(DELETE, { id: 404 });

    expect(update.errors?.[0]?.extensions?.code).toBe('NOT_FOUND');
    expect(remove.errors?.[0]?.extensions?.code).toBe('NOT_FOUND');
  });

  it('never sends stack traces or file paths to the client', async () => {
    const response = await request(app.getHttpServer())
      .post('/graphql')
      .send({ query: GET, variables: { id: 'not-a-number' } });
    const body = response.body as GraphQLResponse<unknown>;

    expect(body.errors?.[0]?.extensions?.code).toBe('BAD_USER_INPUT');
    expect(JSON.stringify(body)).not.toContain('stacktrace');
    expect(JSON.stringify(body)).not.toContain('node_modules');
  });

  it('reports BAD_REQUEST and stores nothing for a blank title', async () => {
    const result = await gql(CREATE, { input: { title: '   ' } });
    const { data } = await gql<{ todos: TodoFields[] }>(LIST);

    expect(result.errors?.[0]?.extensions?.code).toBe('BAD_REQUEST');
    expect(data!.todos).toEqual([]);
  });
});
