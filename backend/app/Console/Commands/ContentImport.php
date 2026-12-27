<?php

namespace App\Console\Commands;

use App\Support\SiteContent;
use Illuminate\Console\Command;
use RuntimeException;

class ContentImport extends Command
{
    protected $signature = 'content:import {file : made by tools/content-snapshot.cjs}
        {--check : only compare the database with the file, write nothing (exit 1 if they differ)}
        {--allow-removed : accept that some lessons are no longer in the file; they are marked, not deleted}';

    protected $description = 'Store every lesson of the site in the database (safe to run again; the site does not read it yet)';

    public function handle(): int
    {
        $check = (bool) $this->option('check');
        try {
            $data = SiteContent::read((string) $this->argument('file'));
            $r = SiteContent::import($data, ! $check, (bool) $this->option('allow-removed'));
        } catch (RuntimeException $e) {
            $this->error($e->getMessage());

            return self::FAILURE;
        }
        $same = ! $r['new'] && ! $r['changed'] && ! $r['removed'] && ! $r['details'];
        $this->info(($check ? ($same ? 'SAME' : 'DIFFERENT') : 'OK').' lessons '.count($data['lesson']).': new '.$r['new'].', changed '.$r['changed'].', same '.$r['same'].', removed '.count($r['removed']).'; other rows changed '.$r['details']);
        $this->line('sha256 '.$data['sha256']);

        return $check && ! $same ? self::FAILURE : self::SUCCESS;
    }
}
