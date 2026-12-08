import { Test } from '@nestjs/testing';
import { TemplateResolver } from './template.resolver';
import { TemplateService } from './template.service';

describe('TemplateResolver', () => {
  const templateService = {
    findAll: jest.fn(),
    create: jest.fn(),
    remove: jest.fn(),
  };
  let resolver: TemplateResolver;

  beforeEach(async () => {
    jest.resetAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        TemplateResolver,
        { provide: TemplateService, useValue: templateService },
      ],
    }).compile();
    resolver = moduleRef.get(TemplateResolver);
  });

  it('passes each operation to the template service', async () => {
    const result = { id: 1 };
    Object.values(templateService).forEach((fn) =>
      fn.mockResolvedValue(result),
    );

    await expect(resolver.taskTemplates()).resolves.toBe(result);
    await expect(
      resolver.createTaskTemplate({ name: 'A', title: 'B' }),
    ).resolves.toBe(result);
    await expect(resolver.deleteTaskTemplate(1)).resolves.toBe(result);

    expect(templateService.create).toHaveBeenCalledWith({
      name: 'A',
      title: 'B',
    });
    expect(templateService.remove).toHaveBeenCalledWith(1);
  });
});
