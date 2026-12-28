<?php

namespace App\Http\Controllers\Admin;

use App\Http\Controllers\Controller;
use App\Models\Setting;
use App\Support\Answers;
use App\Support\AnswerStats;
use Illuminate\Http\Request;
use Illuminate\View\View;

/** «الإجابات»: the lessons and questions children get wrong most (admin only, read-only). */
class AnswersController extends Controller
{
    public function __invoke(Request $request): View
    {
        $text = fn (string $k) => is_string($v = $request->query($k)) ? trim($v) : '';
        $days = isset(AnswerStats::DAYS[(int) $text('days')]) ? (int) $text('days') : 30;
        $grade = isset(Setting::gradeOptions()[(int) $text('grade')]) ? (int) $text('grade') : 0;
        $subject = isset(AnswerStats::subjects()[$text('subject')]) ? $text('subject') : '';
        $codes = AnswerStats::codes($grade, $subject);
        // One lesson: opened from its row, so its grade and subject come with it.
        $lesson = $codes !== null && count($codes) === 1 && $text('lesson') !== '' ? mb_substr($text('lesson'), 0, 80) : null;
        $questions = $lesson !== null || $text('view') === 'questions';
        $rows = $questions ? AnswerStats::questions($days, $codes, $lesson) : AnswerStats::lessons($days, $codes);

        return view('manage.answers', [
            'rows' => $rows->withQueryString(), 'questions' => $questions, 'days' => $days, 'grade' => $grade, 'subject' => $subject, 'lesson' => $lesson,
            'code' => $lesson !== null ? $codes[0] : null, 'total' => AnswerStats::total($days, $codes, $lesson), 'on' => Answers::on(),
        ]);
    }
}
