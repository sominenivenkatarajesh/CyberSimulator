import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import ChapterRunnerView from '../../components/views/ChapterRunnerView';

export default function ChapterRunnerPage() {
  const { slug, chapterId } = useParams();
  const navigate = useNavigate();

  return (
    <ChapterRunnerView
      courseSlug={slug}
      chapterId={chapterId}
      onBack={() => navigate(`/courses/${slug}`)}
      onCompleteChapter={(nextId) => {
        if (nextId) navigate(`/courses/${slug}/chapters/${nextId}`);
        else navigate(`/courses/${slug}`);
      }}
    />
  );
}
