import { api } from '@/lib/api';

export const studentsService = {
  getStudents: async () => {
    const response = await api.get('/students/');
    return response.data.results || response.data;
  },

  createStudent: async (data) => {
    const response = await api.post('/students/', data);
    return response.data;
  },

  /**
   * Upload or replace the profile picture of a student.
   * Sends multipart/form-data to the DRF action endpoint.
   *
   * @param {number} studentId - ID of the student
   * @param {File} imageFile   - File object (from input or webcam capture)
   * @returns {Promise<Object>} Updated student object returned by the backend
   */
  uploadPicture: async (studentId, imageFile) => {
    const formData = new FormData();
    formData.append('profile_picture', imageFile);

    const response = await api.post(
      `/students/${studentId}/upload-picture/`,
      formData,
      {
        headers: {
          // Let the browser set the correct Content-Type including the boundary
          'Content-Type': 'multipart/form-data',
        },
      }
    );
    return response.data;
  },
};
