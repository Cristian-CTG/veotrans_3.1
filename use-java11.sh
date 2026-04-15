#!/bin/bash

# Configuration for Java 11
export JAVA_HOME=/usr/lib/jvm/java-11-openjdk-amd64
export PATH=$JAVA_HOME/bin:$PATH

echo "Java version switched to 11"
java -version
