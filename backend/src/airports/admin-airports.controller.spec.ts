import { CreateAirportDto } from './dto/create-airport.dto';
import { UpdateAirportDto } from './dto/update-airport.dto';
import { AirportsService } from './airports.service';
import { AdminAirportsController } from './admin-airports.controller';

describe('AdminAirportsController', () => {
  const create = jest.fn();
  const update = jest.fn();
  const deleteAirport = jest.fn();
  const airportsService = {
    create,
    update,
    delete: deleteAirport,
  } as unknown as AirportsService;
  let controller: AdminAirportsController;

  beforeEach(() => {
    create.mockReset();
    update.mockReset();
    deleteAirport.mockReset();
    controller = new AdminAirportsController(airportsService);
  });

  it('passes create data to AirportsService', () => {
    const data = { code: 'MNL', city: 'Manila', name: 'Airport' } as CreateAirportDto;
    create.mockReturnValue(data);

    expect(controller.create(data)).toBe(data);
    expect(create).toHaveBeenCalledWith(data);
  });

  it('passes the current code and update body to AirportsService', () => {
    const data = { code: 'CEB' } as UpdateAirportDto;
    update.mockReturnValue(data);

    expect(controller.update('MNL', data)).toBe(data);
    expect(update).toHaveBeenCalledWith('MNL', data);
  });

  it('passes the airport code to AirportsService for deletion', () => {
    const deletedAirport = { code: 'MNL' };
    deleteAirport.mockReturnValue(deletedAirport);

    expect(controller.delete('MNL')).toBe(deletedAirport);
    expect(deleteAirport).toHaveBeenCalledWith('MNL');
  });
});
