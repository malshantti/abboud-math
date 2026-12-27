<?php

namespace App\Console\Commands;

use App\Support\SiteContent;
use Illuminate\Console\Command;
use RuntimeException;

class ContentExport extends Command
{
    protected $signature = 'content:export {file : where to write it (.ndjson.gz)}';

    protected $description = "Write the site's lessons back from the database, in the file format content:import reads";

    public function handle(): int
    {
        try {
            $sha = SiteContent::export((string) $this->argument('file'));
        } catch (RuntimeException $e) {
            $this->error($e->getMessage());

            return self::FAILURE;
        }
        $this->info('OK '.$this->argument('file'));
        $this->line('sha256 '.$sha);

        return self::SUCCESS;
    }
}
