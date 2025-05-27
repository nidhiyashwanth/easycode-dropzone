import { supabase } from './supabase'
import type { FileWithPreview, UploadProgress, UploadResult } from './types'

export class ImageUploadService {
  // Test bucket accessibility
  async testBucketAccess(): Promise<boolean> {
    try {
      console.log('[testBucketAccess] Testing bucket access...')
      
      // Instead of listing buckets, directly try to access the images bucket
      console.log('[testBucketAccess] Attempting to access images bucket directly...')
       
      const { data: files, error: listFilesError } = await supabase.storage
        .from('images')
        .list('', { limit: 1 })
       
      if (listFilesError) {
        console.error('[testBucketAccess] Error accessing bucket contents:', listFilesError)
        
        // If it's a "not found" or "forbidden" error, the bucket might not exist or be accessible
        if (listFilesError.message.includes('not found') || listFilesError.message.includes('Bucket not found')) {
          console.error('[testBucketAccess] Images bucket does not exist or is not accessible')
          return false
        }
        
        // For other errors, we might still be able to upload (could be empty bucket)
        console.log('[testBucketAccess] Bucket exists but got error listing files - this might be normal for empty bucket')
      }
       
      console.log('[testBucketAccess] Bucket is accessible. Files found:', files?.length || 0)
      return true
       
    } catch (error) {
      console.error('[testBucketAccess] Exception:', error)
      return false
    }
  }

  // Get all uploaded images from the bucket
  async getUploadedImages(): Promise<{ success: boolean; images: Array<{ name: string; url: string; size?: number; created_at?: string }> }> {
    try {
      console.log('[getUploadedImages] Fetching uploaded images...')
      
      // List all files in the uploads folder
      const { data: files, error } = await supabase.storage
        .from('images')
        .list('uploads', {
          limit: 100,
          offset: 0,
          sortBy: { column: 'created_at', order: 'desc' }
        })
      
      if (error) {
        console.error('[getUploadedImages] Error listing files:', error)
        return { success: false, images: [] }
      }
      
      console.log('[getUploadedImages] Found files:', files)
      
      // Convert files to image objects with public URLs
      const images = files
        .filter(file => file.name && !file.name.endsWith('/')) // Filter out folders
        .map(file => {
          const filePath = `uploads/${file.name}`
          const { data: urlData } = supabase.storage
            .from('images')
            .getPublicUrl(filePath)
          
          return {
            name: file.name,
            url: urlData.publicUrl,
            size: file.metadata?.size,
            created_at: file.created_at
          }
        })
      
      console.log('[getUploadedImages] Processed images:', images.length)
      return { success: true, images }
      
    } catch (error) {
      console.error('[getUploadedImages] Exception:', error)
      return { success: false, images: [] }
    }
  }

  // Delete an uploaded image
  async deleteUploadedImage(fileName: string): Promise<boolean> {
    try {
      const filePath = `uploads/${fileName}`
      const { error } = await supabase.storage
        .from('images')
        .remove([filePath])

      if (error) {
        console.error('[deleteUploadedImage] Error deleting file:', error)
        return false
      }

      console.log('[deleteUploadedImage] Successfully deleted:', fileName)
      return true
    } catch (error) {
      console.error('[deleteUploadedImage] Exception:', error)
      return false
    }
  }

  private generateFileName(file: File): string {
    const timestamp = Date.now()
    const random = Math.random().toString(36).substring(2, 15)
    
    // Safe file name handling
    let extension = 'jpg' // default extension
    if (file.name && typeof file.name === 'string' && file.name.includes('.')) {
      const parts = file.name.split('.')
      extension = parts[parts.length - 1]?.toLowerCase() || 'jpg'
    } else if (file.type) {
      // Fallback to MIME type
      if (file.type === 'image/png') extension = 'png'
      else if (file.type === 'image/jpeg') extension = 'jpg'
    }
    
    return `${timestamp}_${random}.${extension}`
  }

  async uploadImage(
    file: FileWithPreview | File, 
    onProgress?: (progress: UploadProgress) => void
  ): Promise<UploadResult> {
    try {
      // Use original file if available, otherwise use the file as-is
      const actualFile = ('originalFile' in file && file.originalFile) ? file.originalFile : file
       
      console.log('[uploadImage] Starting upload for file:')
      console.log('  name:', actualFile.name)
      console.log('  size:', actualFile.size)
      console.log('  type:', actualFile.type)
      console.log('  file object:', actualFile)
      console.log('  file constructor:', actualFile.constructor.name)
      console.log('  instanceof File:', actualFile instanceof File)
      console.log('  original file passed:', file)
      console.log('  has originalFile property:', 'originalFile' in file)
       
      // First test bucket access
      const bucketAccessible = await this.testBucketAccess()
      if (!bucketAccessible) {
        throw new Error('Images bucket is not accessible')
      }

      // Validate file type on client side
      console.log('[uploadImage] Validating file type:', actualFile.type)
      const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png']
      if (!actualFile.type || !allowedTypes.includes(actualFile.type)) {
        console.error('[uploadImage] Invalid file type. Expected one of:', allowedTypes, 'Got:', actualFile.type)
        throw new Error(`File type ${actualFile.type} is not supported. Only JPEG and PNG images are allowed.`)
      }

      // Ensure we have a proper File object
      if (!(actualFile instanceof File)) {
        throw new Error('Invalid file object')
      }
       
      const fileName = this.generateFileName(actualFile)
      const filePath = `uploads/${fileName}`
       
      console.log(`[uploadImage] fileName: ${fileName}, filePath: ${filePath}`)

      // Report upload start
      onProgress?.({
        fileId: file.name || actualFile.name,
        progress: 0,
        status: 'uploading'
      })

      // Upload file to Supabase storage with explicit content type
      const { data, error } = await supabase.storage
        .from('images')
        .upload(filePath, actualFile, {
          cacheControl: '3600',
          upsert: false,
          contentType: actualFile.type
        })

      console.log(`[uploadImage] upload response data:`, data, 'error:', error)

      if (error) {
        console.error('Upload error details:', error)
        onProgress?.({
          fileId: file.name || actualFile.name,
          progress: 0,
          status: 'error',
          error: `Upload failed: ${error.message}`
        })
        return { success: false, error: `Upload failed: ${error.message}` }
      }

      // Get public URL
      const { data: urlData } = supabase.storage
        .from('images')
        .getPublicUrl(filePath)

      console.log(`[uploadImage] getPublicUrl for filePath: ${filePath}, urlData:`, urlData)

      const publicUrl = urlData.publicUrl

      // Report success
      onProgress?.({
        fileId: file.name || actualFile.name,
        progress: 100,
        status: 'success',
        url: publicUrl
      })

      return { success: true, url: publicUrl }
    } catch (error) {
      console.error('Upload service error:', error)
      const errorMessage = error instanceof Error ? error.message : 'Upload failed'
      onProgress?.({
        fileId: file.name || 'unknown',
        progress: 0,
        status: 'error',
        error: errorMessage
      })
      return { success: false, error: errorMessage }
    }
  }

  async uploadMultipleImages(
    files: File[],
    onProgress?: (progress: UploadProgress) => void
  ): Promise<UploadResult[]> {
    const uploadPromises = files.map(file => this.uploadImage(file, onProgress))
    return Promise.all(uploadPromises)
  }

  async deleteImage(filePath: string): Promise<boolean> {
    try {
      const { error } = await supabase.storage
        .from('images')
        .remove([filePath])

      return !error
    } catch (error) {
      console.error('Error deleting image:', error)
      return false
    }
  }
}

export const imageUploadService = new ImageUploadService()
