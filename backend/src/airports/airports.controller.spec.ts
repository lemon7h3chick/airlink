import { AirportsService } from './airports.service';
import { AirportsController } from './airports.controller';

describe('AirportsController', () => {
  const findAll = jest.fn();
  const airportsService = { findAll } as unknown as AirportsService;
  let controller: AirportsController;

  beforeEach(() => {
    findAll.mockReset();
    controller = new AirportsController(airportsService);
  });

  it('returns the airport list from AirportsService', () => {
    const airports = [{ code: 'MNL' }];
    findAll.mockReturnValue(airports);

    expect(controller.findAll()).toBe(airports);
    expect(findAll).toHaveBeenCalledTimes(1);
  });
});
