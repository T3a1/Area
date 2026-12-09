FROM node:24-bookworm AS build
ENV ANDROID_HOME=/opt/android-sdk CI=1

RUN apt-get update && apt-get install -y openjdk-17-jdk-headless unzip
RUN curl -fsSL -o /tmp/tools.zip https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip \
 && unzip -q /tmp/tools.zip -d /tmp \
 && yes | /tmp/cmdline-tools/bin/sdkmanager --sdk_root=$ANDROID_HOME --licenses

WORKDIR /app
COPY . .
RUN npm ci
RUN npx expo prebuild --platform android --no-install
RUN cd android && ./gradlew assembleRelease --no-daemon --max-workers=2 \
      -x lintVitalRelease -PreactNativeArchitectures=arm64-v8a,x86_64 \
      -Pandroid.enableMinifyInReleaseBuilds=false

FROM alpine:3
COPY --from=build /app/android/app/build/outputs/apk/release/app-release.apk /client.apk
CMD ["cp", "/client.apk", "/apk/client.apk"]
