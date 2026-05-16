from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from .models import Student, Instructor, Vehicle, Course, Enrollment, Lesson
from .serializers import (
    StudentSerializer, StudentPictureSerializer,
    InstructorSerializer, VehicleSerializer,
    CourseSerializer, EnrollmentSerializer, LessonSerializer
)

ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
MAX_IMAGE_SIZE_MB = 5


class StudentViewSet(viewsets.ModelViewSet):
    queryset = Student.objects.all()
    serializer_class = StudentSerializer
    search_fields = ['first_name', 'last_name', 'email']
    ordering_fields = ['created_at', 'first_name', 'last_name']

    @action(detail=True, methods=['post'], url_path='upload-picture')
    def upload_picture(self, request, pk=None):
        """
        Action endpoint to upload or replace the profile picture of a student.
        Expects multipart/form-data with a 'profile_picture' field.
        """
        student = self.get_object()

        # 1. Validate that the file was sent
        file = request.FILES.get('profile_picture')
        if not file:
            return Response(
                {'error': 'No image file was provided. Send a file in the "profile_picture" field.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # 2. Validate content type
        if file.content_type not in ALLOWED_IMAGE_TYPES:
            return Response(
                {'error': f'Invalid file type "{file.content_type}". Only JPEG, PNG, and WEBP are allowed.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # 3. Validate file size (max 5 MB)
        max_bytes = MAX_IMAGE_SIZE_MB * 1024 * 1024
        if file.size > max_bytes:
            return Response(
                {'error': f'File is too large ({file.size // (1024*1024)} MB). Maximum allowed size is {MAX_IMAGE_SIZE_MB} MB.'},
                status=status.HTTP_400_BAD_REQUEST
            )

        # 4. Delete the old picture if it exists (avoids leaving orphan files)
        if student.profile_picture:
            student.profile_picture.delete(save=False)

        # 5. Use the dedicated serializer to save the new picture
        serializer = StudentPictureSerializer(student, data={'profile_picture': file}, partial=True)
        if serializer.is_valid():
            serializer.save()
            # Return the full student object so the frontend can update in one step
            full_serializer = StudentSerializer(student, context={'request': request})
            return Response(full_serializer.data, status=status.HTTP_200_OK)

        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class InstructorViewSet(viewsets.ModelViewSet):
    queryset = Instructor.objects.all()
    serializer_class = InstructorSerializer


class VehicleViewSet(viewsets.ModelViewSet):
    queryset = Vehicle.objects.all()
    serializer_class = VehicleSerializer


class CourseViewSet(viewsets.ModelViewSet):
    queryset = Course.objects.all()
    serializer_class = CourseSerializer


class EnrollmentViewSet(viewsets.ModelViewSet):
    queryset = Enrollment.objects.all()
    serializer_class = EnrollmentSerializer


class LessonViewSet(viewsets.ModelViewSet):
    queryset = Lesson.objects.all()
    serializer_class = LessonSerializer
