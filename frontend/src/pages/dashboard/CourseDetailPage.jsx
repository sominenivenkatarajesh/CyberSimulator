import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import CourseDetailView from '../../components/views/CourseDetailView';

export default function CourseDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();

  return (
    <CourseDetailView
      courseSlug={slug}
      onBack={() => navigate('/courses')}
      onStartChapter={(courseSlug, chapterId) => {
        navigate(`/courses/${courseSlug}/chapters/${chapterId}`);
      }}
    />
  );
}
