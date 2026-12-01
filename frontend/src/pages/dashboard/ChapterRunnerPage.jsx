import React from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import ChapterRunnerView from '../../components/views/ChapterRunnerView';
import RatingSection from '../../components/shared/RatingSection';

export default function ChapterRunnerPage() {
  const { slug, chapterId } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const initialStep = Math.min(4, Math.max(1, parseInt(searchParams.get('step') || '1', 10) || 1));

  return (
    <div className="space-y-6">
      <ChapterRunnerView
        courseSlug={slug}
        chapterId={chapterId}
        initialStep={initialStep}
        onBack={() => navigate(`/courses/${slug}`)}
        onCompleteChapter={(nextId) => {
          if (nextId) navigate(`/courses/${slug}/chapters/${nextId}`);
          else navigate(`/courses/${slug}`);
        }}
      />
      <div className="max-w-5xl mx-auto px-4 pb-8">
        <RatingSection targetType="chapter" targetId={chapterId} title="Chapter Feedback & Ratings" />
      </div>
    </div>
  );
}
