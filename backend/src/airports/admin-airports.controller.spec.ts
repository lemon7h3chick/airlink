import { Test, TestingModule } from '@nestjs/testing';
import { AdminAirportsController } from './admin-airports.controller';

describe('AdminAirportsController', () => {
  let controller: AdminAirportsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AdminAirportsController],
    }).compile();

    controller = module.get<AdminAirportsController>(AdminAirportsController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
