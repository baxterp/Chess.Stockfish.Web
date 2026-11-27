using Stockfish.NET.Models;
using Xunit;

namespace Stockfish.NET.Tests
{
    public class SettingsTests
    {
        [Fact]
        public void GetPropertiesAsDictionaryReturnsDefaultSettings()
        {
            var properties = new Settings().GetPropertiesAsDictionary();

            Assert.Equal(8, properties.Count);
            Assert.Equal("0", properties["Contempt"]);
            Assert.Equal("0", properties["Threads"]);
            Assert.Equal("False", properties["Ponder"]);
            Assert.Equal("1", properties["MultiPV"]);
            Assert.Equal("20", properties["Skill Level"]);
            Assert.Equal("30", properties["Move Overhead"]);
            Assert.Equal("80", properties["Slow Mover"]);
            Assert.Equal("False", properties["UCI_Chess960"]);
        }

        [Fact]
        public void GetPropertiesAsDictionaryReturnsConfiguredSettings()
        {
            var settings = new Settings(
                contempt: 7,
                threads: 2,
                ponder: true,
                multiPV: 3,
                skillLevel: 12,
                moveOverhead: 45,
                slowMover: 90,
                uciChess960: true);

            var properties = settings.GetPropertiesAsDictionary();

            Assert.Equal("7", properties["Contempt"]);
            Assert.Equal("2", properties["Threads"]);
            Assert.Equal("True", properties["Ponder"]);
            Assert.Equal("3", properties["MultiPV"]);
            Assert.Equal("12", properties["Skill Level"]);
            Assert.Equal("45", properties["Move Overhead"]);
            Assert.Equal("90", properties["Slow Mover"]);
            Assert.Equal("True", properties["UCI_Chess960"]);
        }
    }
}
