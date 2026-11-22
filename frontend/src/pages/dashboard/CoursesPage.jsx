import React from 'react';
import { useNavigate } from 'react-router-dom';
import CoursesView from '../../components/views/CoursesView';

export default function CoursesPage() {
  const navigate = useNavigate();

  return (
    <CoursesView
      onSelectCourse={(slug) => {
        navigate(`/courses/${slug}`);
      }}
    />
  );
}
