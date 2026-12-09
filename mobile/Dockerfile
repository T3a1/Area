# syntax=docker/dockerfile:1
FROM node:24-bookworm AS build
ENV ANDROID_HOME=/opt/android-sdk CI=1

RUN apt-get update \
 && apt-get install -y --no-install-recommends openjdk-17-jdk-headless unzip \
 && rm -rf /var/lib/apt/lists/*
RUN curl -fsSL -o /tmp/tools.zip https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip \
 && unzip -q /tmp/tools.zip -d /tmp \
 && yes | /tmp/cmdline-tools/bin/sdkmanager --sdk_root=$ANDROID_HOME --licenses

WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npx expo prebuild --platform android --no-install --clean
RUN --mount=type=cache,target=/root/.gradle \
    cd android && ./gradlew assembleRelease --no-daemon --max-workers=2 \
      -Dorg.gradle.jvmargs="-Xmx3g -XX:MaxMetaspaceSize=768m" \
      -Pkotlin.compiler.execution.strategy=in-process \
      -x lintVitalRelease -PreactNativeArchitectures=arm64-v8a,x86_64 \
      -Pandroid.enableMinifyInReleaseBuilds=false

FROM alpine:3
COPY --from=build /app/android/app/build/outputs/apk/release/app-release.apk /client.apk
CMD ["cp", "/client.apk", "/apk/client.apk"]
