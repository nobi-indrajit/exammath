package com.indrajit.exammath;

final class DailyChoice {
    private static final long DAY=86_400_000L, INDIA_OFFSET=19_800_000L;
    static long day(long epoch){return Math.floorDiv(epoch+INDIA_OFFSET,DAY);}
    static int index(long epoch,int size){return (int)Math.floorMod(day(epoch),(long)size);}
}
