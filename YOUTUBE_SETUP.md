# YouTube Video Upload API Setup Guide

## 1. Install Required Dependencies

```bash
npm install googleapis
npm install --save-dev @types/googleapis
```

## 2. Google Cloud Console Setup

### Step 1: Create a Google Cloud Project
1. Go to [Google Cloud Console](https://console.cloud.google.com/)
2. Create a new project or select existing one
3. Enable YouTube Data API v3

### Step 2: Create OAuth 2.0 Credentials
1. Go to "APIs & Services" > "Credentials"
2. Click "Create Credentials" > "OAuth 2.0 Client IDs"
3. Set application type to "Web application"
4. Add authorized redirect URIs:
   - `http://localhost:3000/auth/youtube/callback` (for development)
   - Your production callback URL

### Step 3: Get OAuth Tokens
You need to implement OAuth flow to get access and refresh tokens. Here's a simple script:

```javascript
// scripts/getYouTubeTokens.js
const { google } = require('googleapis');
const readline = require('readline');

const oauth2Client = new google.auth.OAuth2(
  'YOUR_CLIENT_ID',
  'YOUR_CLIENT_SECRET',
  'YOUR_REDIRECT_URI'
);

const scopes = [
  'https://www.googleapis.com/auth/youtube.upload',
  'https://www.googleapis.com/auth/youtube'
];

const url = oauth2Client.generateAuthUrl({
  access_type: 'offline',
  scope: scopes,
});

console.log('Authorize this app by visiting this url:', url);

const rl = readline.createInterface({
  input: process.stdin,
  output: process.stdout,
});

rl.question('Enter the code from that page here: ', (code) => {
  rl.close();
  oauth2Client.getToken(code, (err, token) => {
    if (err) {
      console.error('Error retrieving access token', err);
      return;
    }
    console.log('Your tokens:', token);
    // Save these tokens to your .env file
  });
});
```

## 3. Environment Variables

Add these to your `.env` file:

```env
# YouTube API Configuration
YOUTUBE_CLIENT_ID=your_client_id_here
YOUTUBE_CLIENT_SECRET=your_client_secret_here
YOUTUBE_REDIRECT_URI=http://localhost:3000/auth/youtube/callback
YOUTUBE_ACCESS_TOKEN=your_access_token_here
YOUTUBE_REFRESH_TOKEN=your_refresh_token_here
```

## 4. API Endpoints

### Upload Video
```
POST /api/videos/upload
Content-Type: multipart/form-data

Fields:
- video: video file (required)
- title: string (required)
- description: string (optional)
- tags: string (optional, comma-separated)
```

### Get Video Details
```
GET /api/videos/:videoId
```

### Update Video Privacy
```
PUT /api/videos/:videoId/privacy
Content-Type: application/json

Body:
{
  "privacyStatus": "private" | "unlisted" | "public"
}
```

## 5. Usage Examples

### Upload Video (using curl)
```bash
curl -X POST http://localhost:3000/api/videos/upload \
  -H "Authorization: Bearer YOUR_JWT_TOKEN" \
  -F "video=@/path/to/video.mp4" \
  -F "title=My Lecture Video" \
  -F "description=This is a lecture about data structures" \
  -F "tags=education,programming,lecture"
```

### Upload Video (using JavaScript/FormData)
```javascript
const formData = new FormData();
formData.append('video', videoFile);
formData.append('title', 'My Lecture Video');
formData.append('description', 'This is a lecture about data structures');
formData.append('tags', 'education,programming,lecture');

fetch('/api/videos/upload', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${token}`
  },
  body: formData
});
```

## 6. File Limitations

- Maximum file size: 500MB
- Supported formats: MP4, MPEG, MOV, AVI, WMV, WebM, 3GP, FLV
- Only one video file per request

## 7. Security Notes

- All videos are uploaded as private by default
- Only authenticated users can upload videos
- Only HOD and admin roles can change video privacy
- Temporary files are automatically cleaned up after upload
- OAuth tokens should be kept secure and rotated regularly

## 8. Error Handling

The API handles various error scenarios:
- File too large (400)
- Invalid file type (400)
- Missing required fields (400)
- YouTube API errors (500)
- Authentication errors (401)
- Permission errors (403)