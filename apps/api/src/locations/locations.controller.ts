import { Controller, Get, Query } from '@nestjs/common';
import { Public } from '../common/decorators/public.decorator';
import { LocationsService } from './locations.service';

@Controller('locations')
export class LocationsController {
  constructor(private readonly locationsService: LocationsService) {}

  @Public()
  @Get('search')
  async search(
    @Query('q') q = '',
    @Query('country') country = 'IN',
  ) {
    const results = await this.locationsService.search(q, country);
    return { results };
  }
}
