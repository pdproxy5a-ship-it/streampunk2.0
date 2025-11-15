import { NextResponse } from 'next/server';
import { UniversalMusicCrawler } from '@/app/lib/universal-crawler';

// Simple in-memory cache for Vercel (persists between requests in same instance)
let musicCache = {
  tracks: [],
  lastCrawl: null,
  totalTracks: 0,
  crawlCount: 0,
  createdAt: new Date().toISOString()
};

export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const action = searchParams.get('action');
  
  if (action === 'crawl') {
    return await handleUniversalCrawl();
  } else if (action === 'status') {
    return NextResponse.json({
      totalTracks: musicCache.tracks.length,
      lastCrawl: musicCache.lastCrawl,
      crawlCount: musicCache.crawlCount,
      createdAt: musicCache.createdAt,
      sources: [...new Set(musicCache.tracks.map(t => t.source))],
      genres: [...new Set(musicCache.tracks.map(t => t.genre))]
    });
  } else if (action === 'reset') {
    musicCache.tracks = [];
    musicCache.lastCrawl = null;
    musicCache.totalTracks = 0;
    musicCache.crawlCount = 0;
    return NextResponse.json({ message: 'Cache reset' });
  }
  
  // Return current catalog
  return NextResponse.json(musicCache.tracks);
}

async function handleUniversalCrawl() {
  try {
    console.log('🚀 Starting Vercel-optimized universal crawl...');
    
    const crawler = new UniversalMusicCrawler();
    const newTracks = await crawler.crawlInternet();
    
    // Merge with existing tracks
    const allTracks = [...musicCache.tracks, ...newTracks];
    const uniqueTracks = removeDuplicates(allTracks);
    
    // Update cache
    musicCache.tracks = uniqueTracks;
    musicCache.lastCrawl = new Date().toISOString();
    musicCache.totalTracks = uniqueTracks.length;
    musicCache.crawlCount = (musicCache.crawlCount || 0) + 1;
    
    console.log(`✅ Crawl completed! Total tracks: ${uniqueTracks.length}`);
    
    return NextResponse.json({
      success: true,
      message: 'Universal crawl completed successfully',
      newTracks: newTracks.length,
      totalTracks: uniqueTracks.length,
      lastCrawl: musicCache.lastCrawl,
      crawlCount: musicCache.crawlCount,
      tracks: uniqueTracks.slice(0, 100) // Return first 100 tracks
    });
    
  } catch (error) {
    console.error('❌ Universal crawl failed:', error);
    return NextResponse.json({
      success: false,
      error: 'Crawl failed',
      message: error.message,
      // Return cached tracks even if crawl fails
      tracks: musicCache.tracks
    }, { status: 500 });
  }
}

function removeDuplicates(tracks) {
  const seen = new Set();
  return tracks.filter(track => {
    const key = track.url + track.title;
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}

// Initialize with some tracks on first load
if (musicCache.tracks.length === 0) {
  const crawler = new UniversalMusicCrawler();
  crawler.generateTracksFromKnownUrls().then(initialTracks => {
    musicCache.tracks = initialTracks;
    musicCache.totalTracks = initialTracks.length;
    musicCache.createdAt = new Date().toISOString();
    console.log('🎵 Initialized with', initialTracks.length, 'tracks');
  });
}