import React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import CourseDetailView from '../../components/views/CourseDetailView';
import RatingSection from '../../components/shared/RatingSection';

export default function CourseDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();

  return (
    <div className="space-y-6">
      <CourseDetailView
        courseSlug={slug}
        onBack={() => navigate('/courses')}
        onStartChapter={(courseSlug, chapterId) => {
          navigate(`/courses/${courseSlug}/chapters/${chapterId}`);
        }}
      />
      <div className="max-w-5xl mx-auto px-4 pb-8">
        <RatingSection targetType="course" targetId={slug} title="Course Ratings & Reviews" />
      </div>
    </div>
  );
}
