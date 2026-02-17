import { google, youtube_v3 } from 'googleapis';

export const getYouTubeClient = (): youtube_v3.Youtube => {
    const oauth2Client = new google.auth.OAuth2(
        process.env.YOUTUBE_CLIENT_ID,
        process.env.YOUTUBE_CLIENT_SECRET,
        process.env.YOUTUBE_REDIRECT_URI
    );

    oauth2Client.setCredentials({
        refresh_token: process.env.YOUTUBE_REFRESH_TOKEN,
    });

    return google.youtube({
        version: 'v3',
        auth: oauth2Client,
    });
};
