import { Redis } from 'ioredis';
export declare const redis: Redis;
export declare function getRedisConnectionConfig(): {
    host: string;
    port: number;
    username: string | undefined;
    password: string | undefined;
    tls: {} | undefined;
} | {
    host: string;
    port: number;
    username?: undefined;
    password?: undefined;
    tls?: undefined;
};
