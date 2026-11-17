import { VpsType } from '@domain/entities/vps.entity';
import { DataSource, Repository } from 'typeorm';
import { LinkEntity } from '@domain/entities/links.entity';
import { LinkRepository } from './link-repository';

describe('LinkRepository.getPostStarted', () => {
  const createRepository = () => {
    const query = jest.fn().mockResolvedValue([]);
    const repository = new LinkRepository(
      {} as Repository<LinkEntity>,
      { query } as unknown as DataSource,
    );
    return { query, repository };
  };

  it('selects only user-private links for the private VPS group', async () => {
    const { query, repository } = createRepository();

    await repository.getPostStarted(VpsType.UserPrivate);

    expect(query.mock.calls[0][0]).toContain('u.level = 4');
    expect(query.mock.calls[0][0]).toContain('link.user_id AS "userId"');
  });

  it('excludes user-private links from existing post and livestream groups', async () => {
    const { query, repository } = createRepository();

    await repository.getPostStarted(VpsType.Post);
    await repository.getPostStarted(VpsType.Livestream);

    expect(query.mock.calls[0][0]).toContain('u.level != 4');
    expect(query.mock.calls[1][0]).toContain('u.level != 4');
  });
});
