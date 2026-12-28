<?php

namespace App\Console\Commands;

use App\Support\Reviews;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use RuntimeException;

/** Automatic checks only. A person's review is written by that person in the panel; no command can write one. */
class ReviewsImport extends Command
{
    protected $signature = 'reviews:import {files* : JSON files of automatic results} {--check : only count, write nothing (exit 1 if something is missing)}';

    protected $description = 'Store the results of automatic lesson checks in the database (safe to run again)';

    public function handle(): int
    {
        $check = (bool) $this->option('check');
        $all = $new = $current = 0;
        try {
            foreach ($this->argument('files') as $f) {
                $r = Reviews::import((array) json_decode((string) @file_get_contents($f), true), ! $check);
                $this->line(basename($f).': new '.$r['new'].', already stored '.$r['same'].', on the current lesson '.$r['current']);
                $all += $r['new'] + $r['same'];
                $new += $r['new'];
                $current += $r['current'];
            }
        } catch (RuntimeException $e) {
            $this->error($e->getMessage());

            return self::FAILURE;
        }
        $this->info(($check ? ($new ? 'MISSING' : 'SAME') : 'OK').' records '.$all.', in the database '.DB::table('review_events')->where('track', 'auto')->count().', current '.$current.', lessons '.DB::table('content_lessons')->where('made', false)->whereNull('removed_at')->count());

        return $check && $new ? self::FAILURE : self::SUCCESS;
    }
}
