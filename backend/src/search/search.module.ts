import { Global, Module } from '@nestjs/common';
import { EmbeddingsService } from './embeddings.service';
import { SearchIndexService } from './search-index.service';
import { SearchService } from './search.service';

@Global()
@Module({ providers: [EmbeddingsService, SearchIndexService, SearchService], exports: [SearchIndexService, SearchService] })
export class SearchModule {}
