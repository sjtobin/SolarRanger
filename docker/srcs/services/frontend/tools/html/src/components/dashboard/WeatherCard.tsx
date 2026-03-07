'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Sun, Cloud, CloudRain, CloudLightning, Thermometer, Gauge, Zap, Loader2 } from 'lucide-react';

interface WeatherData {
  temp: number;
  clouds: number;
  humidity: number;
  description: string;
  icon: string;
  uvi?: number;
}

interface WeatherCardProps {
  lat: number;
  lon: number;
  systemSizeKW: number;
}

export function WeatherCard({ lat, lon, systemSizeKW }: WeatherCardProps) {
  const t = useTranslations('dashboard');
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function fetchWeather() {
      const apiKey = process.env.NEXT_PUBLIC_OPENWEATHER_API_KEY;

      if (!apiKey || apiKey === 'your_openweather_api_key_here') {
        setError('API Key is missing');
        setLoading(false);
        return;
      }

      try {
        const res = await fetch(
          `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${apiKey}&units=metric`
        );
        
        if (!res.ok) throw new Error('Failed to fetch weather');
        const data = await res.json();

        setWeather({
          temp: data.main.temp,
          clouds: data.clouds.all,
          humidity: data.main.humidity,
          description: data.weather[0].main,
          icon: data.weather[0].icon,
        });
      } catch (err) {
        setError('Failed to load weather data');
      } finally {
        setLoading(false);
      }
    }

    fetchWeather();
  }, [lat, lon, t]);

  const apiKey = process.env.NEXT_PUBLIC_OPENWEATHER_API_KEY;
  const apiKeyMissing = !apiKey || apiKey === 'your_openweather_api_key_here';

  if (loading && !apiKeyMissing) {
    return (
      <Card className="bg-card shadow-sm border-border">
        <CardContent className="flex items-center justify-center p-6 text-muted-foreground">
          <Loader2 className="w-5 h-5 animate-spin mr-2" />
          <span>{t('loading')}</span>
        </CardContent>
      </Card>
    );
  }

  if (apiKeyMissing || error || !weather) {
    if (apiKeyMissing) {
      return (
        <Card className="bg-muted/50 border-dashed border-border">
          <CardContent className="flex flex-col items-center justify-center p-6 text-center space-y-2">
            <Cloud className="w-8 h-8 text-muted-foreground opacity-50" />
            <div className="space-y-1">
              <p className="text-sm font-medium text-muted-foreground">Weather Data (OpenWeather)</p>
              <p className="text-xs text-muted-foreground/60">Please add NEXT_PUBLIC_OPENWEATHER_API_KEY to your .env</p>
            </div>
          </CardContent>
        </Card>
      );
    }
    return null;
  }

  const cloudFactor = Math.max(0.1, 1 - (weather.clouds * 0.8 / 100));
  const estimatedOutputValue = systemSizeKW * cloudFactor;
  // Format to 1 decimal place if not a whole number (Save space on mobile)
  const estimatedOutput = estimatedOutputValue % 1 === 0 
    ? estimatedOutputValue.toString() 
    : estimatedOutputValue.toFixed(1);

  const getWeatherIcon = (desc: string) => {
    switch (desc.toLowerCase()) {
      case 'clear': return <Sun className="text-yellow-500 w-8 h-8" />;
      case 'clouds': return <Cloud className="text-blue-400 w-8 h-8" />;
      case 'rain': 
      case 'drizzle': return <CloudRain className="text-blue-600 w-8 h-8" />;
      case 'thunderstorm': return <CloudLightning className="text-purple-600 w-8 h-8" />;
      default: return <Sun className="text-yellow-500 w-8 h-8" />;
    }
  };

  return (
    <Card className="bg-card shadow-sm border-border overflow-hidden relative group transition-all hover:shadow-md py-3">
      <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-10 transition-opacity">
        <Zap className="w-16 h-16 text-yellow-500" />
      </div>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 px-4 pb-1">
        <CardTitle className="text-sm font-medium text-foreground">
          {t('weatherTitle')}
        </CardTitle>
        <Cloud className="h-4 w-4 text-muted-foreground" />
      </CardHeader>
      <CardContent className="px-4 pb-1">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="flex items-center gap-3">
            {getWeatherIcon(weather.description)}
            <div>
              <p className="text-base md:text-2xl font-bold">{weather.temp.toFixed(1)}°C</p>
              <p className="text-[10px] md:text-xs text-muted-foreground capitalize">{weather.description}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
              <Cloud className="text-blue-500 w-5 h-5" />
            </div>
            <div>
              <div className="text-base md:text-2xl font-bold">{weather.clouds}%</div>
              <p className="text-[10px] md:text-xs text-muted-foreground">{t('cloudCover')}</p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="p-2 bg-orange-50 dark:bg-orange-900/20 rounded-lg">
              <Gauge className="text-orange-500 w-5 h-5" />
            </div>
            <div>
              <div className="text-base md:text-2xl font-bold">{weather.humidity}%</div>
              <p className="text-[10px] md:text-xs text-muted-foreground">{t('humidity')}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 md:gap-3 border-l border-border pl-2 md:pl-4">
            <div className="p-2 bg-yellow-50 dark:bg-yellow-900/20 rounded-lg">
              <Zap className="text-yellow-500 w-5 h-5" />
            </div>
            <div>
              <div className="text-base md:text-2xl font-bold text-yellow-600 dark:text-yellow-500 whitespace-nowrap">{estimatedOutput} kW</div>
              <p className="text-[10px] md:text-xs text-muted-foreground font-medium">{t('estimatedOutput')}</p>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
